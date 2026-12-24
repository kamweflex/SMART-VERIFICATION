import { Router } from 'express';
import { requireAdmin } from '../auth.ts';
import {
  HISTORY_ENDPOINTS,
  callMegadata4u,
  extractAccountSummary,
  fetchMegadata4uCatalog,
  isSafeRelativeEndpointPath,
  readMegadata4uConfig,
} from '../megadata4uClient.ts';

const router = Router();

export const MEGADATA4U_MODULES = [
  { key: 'balance', name: 'Account & Balance Check', detail: 'Live provider wallet balance, account type, and status', state: 'Connected (live)' },
  { key: 'data', name: 'Data Bundles', detail: 'MTN, Airtel, Glo and 9mobile live plans & customer checkout', state: 'Connected (live)' },
  { key: 'airtime', name: 'Airtime Top-up', detail: 'Instant VTU recharge across all 4 networks', state: 'Connected (live)' },
  { key: 'cable', name: 'Cable TV', detail: 'DStv, GOtv and Startimes validation & subscription', state: 'Connected (live)' },
  { key: 'electricity', name: 'Electricity', detail: 'DisCo meter validation & bill payment', state: 'Connected (live)' },
  { key: 'education', name: 'Result Checker PINs', detail: 'WAEC, NECO and NABTEB instant PIN orders', state: 'Connected (live)' },
  { key: 'history', name: 'Transaction History', detail: 'Data, airtime, electricity, cable and exam PIN logs', state: 'Connected (live)' },
  { key: 'recharge_card', name: 'Recharge Card Printing', detail: 'Reseller airtime e-PIN catalog', state: 'Coming soon' },
  { key: 'sms', name: 'Bulk SMS', detail: 'Automated SMS delivery', state: 'Coming soon' },
] as const;

function sanitizeHistoryRows(raw: Record<string, unknown> | null) {
  if (!raw) return { count: 0, results: [] as Array<Record<string, unknown>> };
  const resultsRaw = Array.isArray(raw['results']) ? raw['results'] : [];
  const allowedKeys = [
    'id',
    'ident',
    'plan_network',
    'network_name',
    'network',
    'plan_name',
    'plan_amount',
    'amount',
    'paid_amount',
    'mobile_number',
    'phone_number',
    'smart_card_number',
    'meter_number',
    'cablename',
    'package',
    'disco_name',
    'exam_name',
    'Status',
    'status',
    'create_date',
    'created_at',
    'api_response',
  ];

  const results = resultsRaw.slice(0, 25).map((entry) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return {};
    const src = entry as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of allowedKeys) {
      const value = src[key];
      if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        clean[key] = typeof value === 'string' ? value.slice(0, 180) : value;
      }
    }
    return clean;
  });

  return {
    count: typeof raw['count'] === 'number' ? raw['count'] : results.length,
    results,
  };
}

router.get('/status', requireAdmin('api_config:manage'), (_req, res) => {
  const cfg = readMegadata4uConfig();
  res.json({
    ok: true,
    provider: 'Megadata4u',
    configured: cfg.configured,
    keyEnvName: cfg.keyEnvName,
    keyLast4: cfg.keyLast4,
    baseUrl: cfg.baseUrl,
    baseUrlValid: Boolean(cfg.validBaseUrl),
    baseUrlError: cfg.baseUrlError,
    authScheme: cfg.authScheme,
    environment: cfg.environment,
    accountEndpointConfigured: isSafeRelativeEndpointPath(cfg.accountEndpointPath),
    accountEndpointPath: cfg.accountEndpointPath,
    purchasesEnabled: cfg.configured && Boolean(cfg.validBaseUrl),
    modules: MEGADATA4U_MODULES,
  });
});

router.post('/test-connection', requireAdmin('api_config:manage'), async (_req, res) => {
  const cfg = readMegadata4uConfig();
  const result = await callMegadata4u(cfg.accountEndpointPath);
  if (!result.ok || !result.data) {
    res.status(result.status >= 400 && result.status < 600 ? (result.status === 401 || result.status === 403 ? 502 : result.status) : 502).json({
      ok: false,
      configured: cfg.configured,
      providerHttpStatus: result.status,
      message: result.error || 'Unable to verify SmartVerify VTU connection.',
    });
    return;
  }

  res.json({
    ok: true,
    configured: true,
    providerHttpStatus: result.status,
    message: 'SmartVerify VTU account connected and verified live.',
    account: extractAccountSummary(result.data),
  });
});

router.get('/catalog', requireAdmin('api_config:manage'), async (req, res) => {
  const forceRefresh = req.query['refresh'] === '1';
  const result = await fetchMegadata4uCatalog(forceRefresh);
  if (!result.ok || !result.catalog) {
    res.status(502).json({ ok: false, message: result.error || 'Unable to fetch live SmartVerify VTU catalogue.' });
    return;
  }
  res.json({ ok: true, ...result.catalog });
});

router.get('/history', requireAdmin('api_config:manage'), async (req, res) => {
  const type = String(req.query['type'] || 'topup').toLowerCase();
  const path = HISTORY_ENDPOINTS[type];
  if (!path) {
    res.status(400).json({ ok: false, message: 'type must be data, topup, billpayment, cablesub or epin.' });
    return;
  }

  const result = await callMegadata4u(path);
  if (!result.ok || !result.data) {
    res.status(result.status >= 400 && result.status < 600 ? (result.status === 401 || result.status === 403 ? 502 : result.status) : 502).json({
      ok: false,
      message: result.error || 'Unable to load SmartVerify VTU transaction history.',
      providerHttpStatus: result.status,
    });
    return;
  }

  const sanitized = sanitizeHistoryRows(result.data);
  res.json({
    ok: true,
    type,
    count: sanitized.count,
    transactions: sanitized.results,
  });
});

export default router;
