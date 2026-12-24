import { Router } from 'express';
import { requireAdmin } from '../auth.ts';

const router = Router();

const DEFAULT_BASE_URL = 'https://megadata4u.com';
const REQUEST_TIMEOUT_MS = 15000;

const ALLOWED_AUTH_SCHEMES = new Set(['Token', 'Bearer']);
const ALLOWED_ENVIRONMENTS = new Set(['sandbox', 'live']);

export const MEGADATA4U_MODULES = [
  { key: 'data', name: 'Data Bundles', detail: 'MTN, Airtel, Glo and 9mobile data plans', state: 'Awaiting Developer API contract' },
  { key: 'airtime', name: 'Airtime Top-up', detail: 'Instant mobile recharge across supported networks', state: 'Awaiting Developer API contract' },
  { key: 'cable', name: 'Cable TV', detail: 'DStv, GOtv and Startimes subscriptions and validation', state: 'Awaiting Developer API contract' },
  { key: 'electricity', name: 'Electricity', detail: 'DisCo meter validation and token payments', state: 'Awaiting Developer API contract' },
  { key: 'education', name: 'Result Checker PINs', detail: 'WAEC, NECO, NABTEB and exam PINs', state: 'Awaiting Developer API contract' },
  { key: 'sms', name: 'Bulk SMS', detail: 'Automated SMS delivery and status tracking', state: 'Awaiting Developer API contract' },
  { key: 'recharge_card', name: 'Recharge Card Printing', detail: 'Airtime e-PIN generation for resellers', state: 'Awaiting Developer API contract' },
  { key: 'balance', name: 'Account & Balance Check', detail: 'Read-only provider wallet and profile status', state: 'Awaiting endpoint path confirmation' },
  { key: 'history', name: 'Transaction History & Status', detail: 'Requery and reconcile provider transactions', state: 'Awaiting endpoint path confirmation' },
] as const;

function readConfig() {
  const apiKey = process.env['MEGADATA4U_API_KEY']?.trim() || '';
  const rawBaseUrl = (process.env['MEGADATA4U_API_BASE_URL'] || DEFAULT_BASE_URL).trim();
  const rawAuthScheme = (process.env['MEGADATA4U_AUTH_SCHEME'] || 'Token').trim();
  const rawEnv = (process.env['MEGADATA4U_ENVIRONMENT'] || 'sandbox').trim().toLowerCase();

  const authScheme = ALLOWED_AUTH_SCHEMES.has(rawAuthScheme) ? rawAuthScheme : 'Token';
  const environment = ALLOWED_ENVIRONMENTS.has(rawEnv) ? rawEnv : 'sandbox';

  let validBaseUrl: URL | null = null;
  let baseUrlError: string | null = null;

  try {
    const parsed = new URL(rawBaseUrl);
    if (parsed.protocol !== 'https:') {
      throw new Error('Megadata4u API base URL must use HTTPS.');
    }
    const hostname = parsed.hostname.toLowerCase();
    const isAllowedHost = hostname === 'megadata4u.com' || hostname.endsWith('.megadata4u.com');
    if (!isAllowedHost) {
      throw new Error('Megadata4u API base URL must point to megadata4u.com or a megadata4u.com subdomain.');
    }
    validBaseUrl = parsed;
  } catch (err) {
    baseUrlError = err instanceof Error ? err.message : 'Invalid Megadata4u API base URL.';
  }

  return {
    apiKey,
    configured: apiKey.length > 0,
    keyLast4: apiKey.length >= 4 ? apiKey.slice(-4) : null,
    baseUrl: validBaseUrl ? validBaseUrl.origin : rawBaseUrl,
    validBaseUrl,
    baseUrlError,
    authScheme,
    environment,
    accountEndpointPath: (process.env['MEGADATA4U_ACCOUNT_ENDPOINT'] || '').trim(),
  };
}

function isSafeRelativeEndpointPath(pathValue: string): boolean {
  if (!pathValue) return false;
  if (!pathValue.startsWith('/') || pathValue.startsWith('//')) return false;
  if (pathValue.includes('..') || pathValue.includes('\\') || pathValue.includes('@')) return false;
  return true;
}

function redactSummary(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const source = input as Record<string, unknown>;
  const safeKeys = [
    'status',
    'message',
    'detail',
    'balance',
    'wallet_balance',
    'username',
    'email',
    'full_name',
    'account_type',
  ];
  const output: Record<string, unknown> = {};
  for (const key of safeKeys) {
    const val = source[key];
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
      output[key] = typeof val === 'string' ? val.slice(0, 160) : val;
    }
  }
  return Object.keys(output).length > 0 ? output : null;
}

router.get('/status', requireAdmin('api_config:manage'), (_req, res) => {
  const cfg = readConfig();
  res.json({
    ok: true,
    provider: 'Megadata4u',
    configured: cfg.configured,
    keyLast4: cfg.keyLast4,
    baseUrl: cfg.baseUrl,
    baseUrlValid: Boolean(cfg.validBaseUrl),
    baseUrlError: cfg.baseUrlError,
    authScheme: cfg.authScheme,
    environment: cfg.environment,
    accountEndpointConfigured: isSafeRelativeEndpointPath(cfg.accountEndpointPath),
    purchasesEnabled: false,
    modules: MEGADATA4U_MODULES,
  });
});

router.post('/test-connection', requireAdmin('api_config:manage'), async (_req, res) => {
  const cfg = readConfig();
  if (!cfg.configured) {
    res.status(503).json({
      ok: false,
      configured: false,
      message: 'MEGADATA4U_API_KEY is not configured in server-side Secrets yet.',
    });
    return;
  }

  if (!cfg.validBaseUrl) {
    res.status(400).json({
      ok: false,
      configured: true,
      message: cfg.baseUrlError || 'Invalid MEGADATA4U_API_BASE_URL.',
    });
    return;
  }

  if (!isSafeRelativeEndpointPath(cfg.accountEndpointPath)) {
    res.status(409).json({
      ok: false,
      configured: true,
      needsEndpointDocs: true,
      message:
        'MEGADATA4U_API_KEY is saved, but MEGADATA4U_ACCOUNT_ENDPOINT is not set yet. Confirm the exact read-only balance/profile endpoint path from your Megadata4u Developer API dashboard before testing live requests.',
    });
    return;
  }

  let endpoint: URL;
  try {
    endpoint = new URL(cfg.accountEndpointPath, cfg.validBaseUrl);
    if (endpoint.protocol !== 'https:' || endpoint.origin !== cfg.validBaseUrl.origin) {
      throw new Error('Invalid endpoint origin.');
    }
  } catch {
    res.status(400).json({
      ok: false,
      configured: true,
      message: 'MEGADATA4U_ACCOUNT_ENDPOINT must be a valid relative path on the configured Megadata4u origin.',
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'GET',
      redirect: 'manual',
      headers: {
        Authorization: `${cfg.authScheme} ${cfg.apiKey}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const rawBody = isJson ? await response.json().catch(() => null) : null;

    if (!response.ok) {
      res.status(502).json({
        ok: false,
        configured: true,
        providerHttpStatus: response.status,
        message:
          response.status === 401 || response.status === 403
            ? 'Megadata4u rejected the API token or auth scheme. Check MEGADATA4U_API_KEY and MEGADATA4U_AUTH_SCHEME.'
            : `Megadata4u returned HTTP ${response.status} for the configured read-only endpoint.`,
      });
      return;
    }

    res.json({
      ok: true,
      configured: true,
      providerHttpStatus: response.status,
      message: 'Megadata4u read-only endpoint responded successfully.',
      summary: redactSummary(rawBody),
    });
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'AbortError';
    console.error('Megadata4u connection check failed:', timedOut ? 'timeout' : 'network error');
    res.status(timedOut ? 504 : 502).json({
      ok: false,
      configured: true,
      message: timedOut
        ? 'Megadata4u connection check timed out.'
        : 'Unable to reach Megadata4u right now.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

export default router;
