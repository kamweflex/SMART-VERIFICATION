const DEFAULT_BASE_URL = 'https://megadata4u.com';
const DEFAULT_ACCOUNT_ENDPOINT = '/api/user/';
const READ_TIMEOUT_MS = 18000;
const PURCHASE_TIMEOUT_MS = 24000;
const CATALOG_CACHE_TTL_MS = 60_000;
const CATALOG_STALE_FALLBACK_MS = 15 * 60_000;

const ALLOWED_AUTH_SCHEMES = new Set(['Token', 'Bearer']);
const ALLOWED_ENVIRONMENTS = new Set(['sandbox', 'live']);

export const NETWORK_IDS = {
  MTN: 1,
  GLO: 2,
  '9MOBILE': 3,
  AIRTEL: 4,
} as const;

export type VtuNetwork = keyof typeof NETWORK_IDS;

export const CABLE_IDS = {
  GOTV: 1,
  DSTV: 2,
  STARTIME: 3,
} as const;

export type CableProvider = keyof typeof CABLE_IDS;

export const DISCO_LIST = [
  { id: 1, name: 'Ikeja Electric' },
  { id: 2, name: 'Eko Electric' },
  { id: 3, name: 'Abuja Electric' },
  { id: 4, name: 'Kano Electric' },
  { id: 5, name: 'Enugu Electric' },
  { id: 6, name: 'Port Harcourt Electric' },
  { id: 7, name: 'Ibadan Electric' },
  { id: 8, name: 'Kaduna Electric' },
  { id: 9, name: 'Jos Electric' },
  { id: 10, name: 'Benin Electric' },
  { id: 11, name: 'Yola Electric' },
] as const;

export const HISTORY_ENDPOINTS: Record<string, string> = {
  data: '/api/data/',
  topup: '/api/topup/',
  billpayment: '/api/billpayment/',
  cablesub: '/api/cablesub/',
  epin: '/api/epin/',
};

export interface Megadata4uConfig {
  apiKey: string;
  configured: boolean;
  keyEnvName: string | null;
  keyLast4: string | null;
  baseUrl: string;
  validBaseUrl: URL | null;
  baseUrlError: string | null;
  authScheme: string;
  environment: string;
  accountEndpointPath: string;
}

export interface Megadata4uAccountSummary {
  username: string | null;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  userType: string | null;
  walletBalance: number;
  accountBalance: number;
  balanceAvailable: boolean;
  bonusBalance: number;
  emailVerified: boolean;
  accountVerified: boolean;
}

export interface DataPlanEntry {
  id: number;
  dataplan_id: string;
  network: number;
  plan_type: string;
  plan_network: string;
  month_validate: string;
  plan: string;
  plan_amount: string;
  priceNaira: number;
  priceKobo: number;
}

export interface CablePlanEntry {
  id: number;
  cableplan_id: string;
  cable: string;
  package: string;
  plan_amount: string;
  priceNaira: number;
  priceKobo: number;
}

export interface CatalogBundle {
  account: Megadata4uAccountSummary | null;
  dataPlans: {
    MTN: DataPlanEntry[];
    AIRTEL: DataPlanEntry[];
    GLO: DataPlanEntry[];
    '9MOBILE': DataPlanEntry[];
  };
  cablePlans: {
    GOTV: CablePlanEntry[];
    DSTV: CablePlanEntry[];
    STARTIMES: CablePlanEntry[];
  };
  examPrices: Record<string, { amount: number; priceKobo: number }>;
  airtimePercentages: Record<string, unknown> | null;
}

export interface FetchJsonResult {
  ok: boolean;
  status: number;
  data: Record<string, unknown> | null;
  error?: string;
  timedOut?: boolean;
  networkError?: boolean;
}

let userCache: { data: Record<string, unknown>; fetchedAt: number } | null = null;
let networkCache: { data: Record<string, unknown>; fetchedAt: number } | null = null;

export function readMegadata4uConfig(): Megadata4uConfig {
  const rawToken =
    process.env['MEGADATA4U_API_TOKEN']?.trim() ||
    process.env['MEGADATA4U_API_KEY']?.trim() ||
    '';
  const apiKey = rawToken.replace(/^["']|["']$/g, '').trim();
  const rawBaseUrl = (process.env['MEGADATA4U_API_BASE_URL'] || DEFAULT_BASE_URL).trim();
  const rawAuthScheme = (process.env['MEGADATA4U_AUTH_SCHEME'] || 'Token').trim();
  const rawEnv = (process.env['MEGADATA4U_ENVIRONMENT'] || 'live').trim().toLowerCase();
  const rawAccountPath = (process.env['MEGADATA4U_ACCOUNT_ENDPOINT'] || DEFAULT_ACCOUNT_ENDPOINT).trim();

  const authScheme = ALLOWED_AUTH_SCHEMES.has(rawAuthScheme) ? rawAuthScheme : 'Token';
  const environment = ALLOWED_ENVIRONMENTS.has(rawEnv) ? rawEnv : 'live';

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
    keyEnvName: process.env['MEGADATA4U_API_TOKEN']?.trim()
      ? 'MEGADATA4U_API_TOKEN'
      : process.env['MEGADATA4U_API_KEY']?.trim()
        ? 'MEGADATA4U_API_KEY'
        : null,
    keyLast4: apiKey.length >= 4 ? apiKey.slice(-4) : null,
    baseUrl: validBaseUrl ? validBaseUrl.origin : rawBaseUrl,
    validBaseUrl,
    baseUrlError,
    authScheme,
    environment,
    accountEndpointPath: rawAccountPath,
  };
}

export function isSafeRelativeEndpointPath(pathValue: string): boolean {
  if (!pathValue) return false;
  if (!pathValue.startsWith('/') || pathValue.startsWith('//')) return false;
  if (pathValue.includes('..') || pathValue.includes('\\') || pathValue.includes('@')) return false;
  return true;
}

function buildSafeEndpointUrl(cfg: Megadata4uConfig, endpointPath: string, query?: Record<string, string>): URL {
  if (!cfg.validBaseUrl) throw new Error(cfg.baseUrlError || 'Invalid MEGADATA4U_API_BASE_URL.');
  if (!isSafeRelativeEndpointPath(endpointPath)) throw new Error('Endpoint path must be a valid relative path.');
  const endpoint = new URL(endpointPath, cfg.validBaseUrl);
  if (endpoint.protocol !== 'https:' || endpoint.origin !== cfg.validBaseUrl.origin) {
    throw new Error('Endpoint origin does not match Megadata4u base URL.');
  }
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      endpoint.searchParams.set(k, v);
    }
  }
  return endpoint;
}

export async function callMegadata4u(
  endpointPath: string,
  options?: {
    method?: 'GET' | 'POST';
    query?: Record<string, string>;
    body?: Record<string, unknown>;
    timeoutMs?: number;
  },
): Promise<FetchJsonResult> {
  const cfg = readMegadata4uConfig();
  if (!cfg.configured) {
    return { ok: false, status: 503, data: null, error: 'MEGADATA4U_API_TOKEN is not configured in server-side Secrets.' };
  }
  if (!cfg.validBaseUrl) {
    return { ok: false, status: 400, data: null, error: cfg.baseUrlError || 'Invalid MEGADATA4U_API_BASE_URL.' };
  }

  let endpoint: URL;
  try {
    endpoint = buildSafeEndpointUrl(cfg, endpointPath, options?.query);
  } catch (err) {
    return { ok: false, status: 400, data: null, error: err instanceof Error ? err.message : 'Invalid endpoint URL.' };
  }

  const method = options?.method || 'GET';
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options?.timeoutMs ?? (method === 'POST' ? PURCHASE_TIMEOUT_MS : READ_TIMEOUT_MS),
  );

  try {
    const headers: Record<string, string> = {
      Authorization: `${cfg.authScheme} ${cfg.apiKey}`,
      Accept: 'application/json',
    };
    if (method === 'POST') {
      headers['Content-Type'] = 'application/json';
    }

    const response = await fetch(endpoint, {
      method,
      redirect: 'manual',
      headers,
      body: method === 'POST' ? JSON.stringify(options?.body ?? {}) : undefined,
      signal: controller.signal,
    });

    const rawText = await response.text().catch(() => '');
    const trimmedText = rawText.trim();
    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    let raw: unknown = null;
    if (contentType.includes('application/json') || trimmedText.startsWith('{')) {
      try {
        raw = trimmedText ? JSON.parse(trimmedText) : null;
      } catch {
        raw = null;
      }
    }
    const data = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;

    if (endpoint.pathname === new URL(cfg.accountEndpointPath, cfg.validBaseUrl).pathname) {
      const redactSensitive = (value: unknown, key = '', depth = 0): unknown => {
        if (depth > 10) return '[max-depth]';
        const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (/^(email|phone|fullname|firstname|lastname|username|password|token|apikey|authorization|secret|nin|bvn|ident|accountnumber)$/.test(normalized)) return '[redacted]';
        if (Array.isArray(value)) return value.map((item) => redactSensitive(item, key, depth + 1));
        if (value && typeof value === 'object') {
          return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([childKey, child]) => [childKey, redactSensitive(child, childKey, depth + 1)]));
        }
        if (typeof value === 'string' && /^\\d{7,}$/.test(value)) return '[redacted-number]';
        return value;
      };
      console.info('[MEGADATA4U balance] Account endpoint response (sensitive identity fields redacted):', {
        httpStatus: response.status,
        contentType,
        body: raw === null ? trimmedText.slice(0, 12000) : redactSensitive(raw),
      });
    }

    if (!response.ok) {
      const providerErr = extractProviderMessage(data);
      return {
        ok: false,
        status: response.status,
        data,
        error:
          providerErr ||
          (response.status === 401 || response.status === 403
            ? 'Megadata4u rejected the API token or auth scheme. Check MEGADATA4U_API_TOKEN and MEGADATA4U_AUTH_SCHEME.'
            : `Megadata4u returned HTTP ${response.status}.`),
      };
    }

    return { ok: true, status: response.status, data };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === 'AbortError';
    console.error('Megadata4u request failed:', method, endpointPath, timedOut ? 'timeout' : 'network error');
    return {
      ok: false,
      status: timedOut ? 504 : 502,
      data: null,
      timedOut,
      networkError: true,
      error: timedOut ? 'Virtual Purchases request timed out.' : 'Unable to reach Virtual Purchases service right now.',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function extractProviderMessage(data: Record<string, unknown> | null): string | null {
  if (!data) return null;
  for (const key of ['error', 'detail', 'message', 'api_response']) {
    const val = data[key];
    if (typeof val === 'string' && val.trim()) return val.trim().slice(0, 200);
    if (Array.isArray(val) && typeof val[0] === 'string' && val[0].trim()) return val[0].trim().slice(0, 200);
  }
  // DRF field validation errors: { field: ["msg"] }
  for (const [k, v] of Object.entries(data)) {
    if (Array.isArray(v) && typeof v[0] === 'string' && v[0].trim()) {
      return `${k}: ${v[0].trim()}`.slice(0, 200);
    }
  }
  return null;
}

export function extractAccountSummary(payload: Record<string, unknown>): Megadata4uAccountSummary {
  const asRecord = (value: unknown): Record<string, unknown> | null =>
    value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  const parseMoney = (value: unknown): number | null => {
    if (typeof value === 'number') return Number.isFinite(value) && value >= 0 ? value : null;
    if (typeof value !== 'string' || !value.trim()) return null;
    const cleaned = value.replace(/,/g, '').replace(/[^0-9.-]/g, '');
    if (!cleaned || ['-', '.', '-.'].includes(cleaned)) return null;
    const amount = Number(cleaned);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  };
  const preferredKeys = new Set([
    'accountbalance', 'walletbalance', 'availablebalance', 'balanceavailable',
    'mainbalance', 'userbalance', 'currentbalance', 'closingbalance',
    'creditbalance', 'accountcredit', 'walletcredit', 'balance', 'credit',
    'databalance', 'datacredit', 'vtubalance',
  ]);
  const fallbackKeys = new Set(['wallet', 'amount']);
  const entries: Array<{ key: string; value: unknown; path: string; depth: number }> = [];
  const visited = new Set<object>();
  const walk = (value: unknown, path: string, depth: number): void => {
    if (!value || typeof value !== 'object' || Array.isArray(value) || depth > 8 || visited.has(value)) return;
    visited.add(value);
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const childPath = path ? `${path}.${key}` : key;
      const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (preferredKeys.has(normalizedKey) || fallbackKeys.has(normalizedKey)) {
        entries.push({ key: normalizedKey, value: child, path: childPath, depth });
      }
      if (child && typeof child === 'object') walk(child, childPath, depth + 1);
    }
  };
  walk(payload, '', 0);
  const preferred = entries
    .filter((entry) => preferredKeys.has(entry.key) && parseMoney(entry.value) !== null)
    .sort((a, b) => a.depth - b.depth);
  const fallback = entries
    .filter((entry) => fallbackKeys.has(entry.key) && /account|user|wallet|balance|credit/i.test(entry.path) && parseMoney(entry.value) !== null)
    .sort((a, b) => a.depth - b.depth);
  const selected = preferred[0] || fallback[0];
  const parsedBalance = parseMoney(selected?.value);
  const balanceAvailable = parsedBalance !== null;
  const dataObject = asRecord(payload['data']);
  const userObj =
    asRecord(payload['user']) || asRecord(dataObject?.['user']) ||
    asRecord(payload['account']) || asRecord(dataObject?.['account']) || dataObject || payload;

  if (!balanceAvailable) {
    console.warn('[MEGADATA4U balance] No recognized numeric balance field in successful account response.', {
      endpoint: readMegadata4uConfig().accountEndpointPath,
      topLevelKeys: Object.keys(payload),
      candidateBalanceFields: entries.map(({ path, value }) => ({
        path, value: typeof value === 'string' || typeof value === 'number' ? value : '[nested object]',
      })),
    });
  }
  return {
    username: typeof userObj['username'] === 'string' ? userObj['username'] : null,
    fullName: typeof userObj['FullName'] === 'string' ? userObj['FullName'] : null,
    email: typeof userObj['email'] === 'string' ? userObj['email'] : null,
    phone: typeof userObj['Phone'] === 'string' ? userObj['Phone'] : null,
    userType: typeof userObj['user_type'] === 'string' ? userObj['user_type'] : null,
    walletBalance: parsedBalance ?? 0,
    accountBalance: parsedBalance ?? 0,
    balanceAvailable,
    bonusBalance: parseMoney(userObj['bonus_balance'] ?? userObj['bonusBalance']) ?? 0,
    emailVerified: Boolean(userObj['email_verify']),
    accountVerified: Boolean(userObj['verify']),
  };
}

function normalizeDataPlans(raw: unknown): DataPlanEntry[] {
  if (!Array.isArray(raw)) return [];
  const plans: DataPlanEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const src = item as Record<string, unknown>;
    const id = Number(src['dataplan_id'] ?? src['id']);
    const priceNaira = Number(src['plan_amount']);
    if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(priceNaira) || priceNaira <= 0) continue;
    plans.push({
      id,
      dataplan_id: String(src['dataplan_id'] ?? src['id']),
      network: Number(src['network'] ?? 0) || 0,
      plan_type: String(src['plan_type'] || ''),
      plan_network: String(src['plan_network'] || ''),
      month_validate: String(src['month_validate'] || ''),
      plan: String(src['plan'] || ''),
      plan_amount: String(src['plan_amount'] || priceNaira),
      priceNaira,
      priceKobo: Math.round(priceNaira * 100),
    });
  }
  return plans;
}

function normalizeCablePlans(raw: unknown): CablePlanEntry[] {
  if (!Array.isArray(raw)) return [];
  const plans: CablePlanEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const src = item as Record<string, unknown>;
    const id = Number(src['cableplan_id'] ?? src['id']);
    const priceNaira = Number(src['plan_amount']);
    if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(priceNaira) || priceNaira <= 0) continue;
    plans.push({
      id,
      cableplan_id: String(src['cableplan_id'] ?? src['id']),
      cable: String(src['cable'] || ''),
      package: String(src['package'] || ''),
      plan_amount: String(src['plan_amount'] || priceNaira),
      priceNaira,
      priceKobo: Math.round(priceNaira * 100),
    });
  }
  return plans;
}

export async function fetchMegadata4uCatalog(forceRefresh = false): Promise<{
  ok: boolean;
  error?: string;
  catalog?: CatalogBundle;
}> {
  const cfg = readMegadata4uConfig();
  const now = Date.now();

  let userData = !forceRefresh && userCache && now - userCache.fetchedAt < CATALOG_CACHE_TTL_MS ? userCache.data : null;
  let networkData = !forceRefresh && networkCache && now - networkCache.fetchedAt < CATALOG_CACHE_TTL_MS ? networkCache.data : null;

  const [userRes, netRes]: [FetchJsonResult, FetchJsonResult] = await Promise.all([
    userData ? Promise.resolve({ ok: true, status: 200, data: userData }) : callMegadata4u(cfg.accountEndpointPath),
    networkData ? Promise.resolve({ ok: true, status: 200, data: networkData }) : callMegadata4u('/api/network/'),
  ]);

  if (!userRes.ok && !netRes.ok) {
    // Serve last-known-good cached catalog on brief upstream glitches so browsing never breaks.
    // Purchases still validate live pricing/status and are never silently skipped.
    const staleUserOk = userCache && now - userCache.fetchedAt < CATALOG_STALE_FALLBACK_MS;
    const staleNetOk = networkCache && now - networkCache.fetchedAt < CATALOG_STALE_FALLBACK_MS;
    if (!forceRefresh && (staleUserOk || staleNetOk)) {
      userData = staleUserOk ? userCache!.data : null;
      networkData = staleNetOk ? networkCache!.data : null;
    } else {
      return { ok: false, error: userRes.error || netRes.error || 'Unable to fetch live Virtual Purchases catalogue.' };
    }
  }

  if (userRes.ok && userRes.data) {
    userData = userRes.data;
    userCache = { data: userRes.data, fetchedAt: now };
  }
  if (netRes.ok && netRes.data) {
    networkData = netRes.data;
    networkCache = { data: netRes.data, fetchedAt: now };
  }

  const cableRaw =
    userData?.['Cableplan'] && typeof userData['Cableplan'] === 'object' && !Array.isArray(userData['Cableplan'])
      ? (userData['Cableplan'] as Record<string, unknown>)
      : {};
  const examRaw =
    userData?.['Exam'] && typeof userData['Exam'] === 'object' && !Array.isArray(userData['Exam'])
      ? (userData['Exam'] as Record<string, unknown>)
      : {};

  const examPrices: Record<string, { amount: number; priceKobo: number }> = {};
  for (const [k, v] of Object.entries(examRaw)) {
    const amount = Number((v as { amount?: unknown } | null)?.amount);
    if (Number.isFinite(amount) && amount > 0) {
      examPrices[k] = { amount, priceKobo: Math.round(amount * 100) };
    }
  }

  return {
    ok: true,
    catalog: {
      account: userData ? extractAccountSummary(userData) : null,
      dataPlans: {
        MTN: normalizeDataPlans(networkData?.['MTN_PLAN']),
        AIRTEL: normalizeDataPlans(networkData?.['AIRTEL_PLAN']),
        GLO: normalizeDataPlans(networkData?.['GLO_PLAN']),
        '9MOBILE': normalizeDataPlans(networkData?.['9MOBILE_PLAN']),
      },
      cablePlans: {
        GOTV: normalizeCablePlans(cableRaw['GOTVPLAN']),
        DSTV: normalizeCablePlans(cableRaw['DSTVPLAN']),
        STARTIMES: normalizeCablePlans(cableRaw['STARTIMEPLAN']),
      },
      examPrices,
      airtimePercentages:
        userData?.['topuppercentage'] && typeof userData['topuppercentage'] === 'object'
          ? (userData['topuppercentage'] as Record<string, unknown>)
          : null,
    },
  };
}

export function clearMegadata4uUserCache() {
  userCache = null;
}

const PROVIDER_BALANCE_REGEX =
  /insufficient|low\s*(wallet|balance|fund)|balance\s*(is\s*)?(too\s*)?low|fund\s*your|deposit|credit\s*your|not\s*enough\s*(balance|fund|money|credit)/i;
const PROVIDER_INTERNAL_REGEX =
  /megadata|hubbu|vtugate|api\s*key|token|unauthorized|forbidden|bad\s*gateway|http\s*[45]\d\d|endpoint|server\s*error|secret|balance|wallet|fund|deposit/i;

export function isProviderBalanceMessage(raw: string | undefined | null): boolean {
  if (!raw) return false;
  return PROVIDER_BALANCE_REGEX.test(raw);
}

export function sanitizeCustomerProviderMessage(
  raw: string | undefined | null,
  state: 'succeeded' | 'pending' | 'failed',
): string {
  if (state === 'succeeded') {
    if (!raw || PROVIDER_INTERNAL_REGEX.test(raw)) {
      return 'Order completed successfully.';
    }
    return raw;
  }
  if (state === 'pending') {
    return 'Your order is being processed. Please check back in a few minutes.';
  }
  if (!raw || PROVIDER_BALANCE_REGEX.test(raw) || PROVIDER_INTERNAL_REGEX.test(raw)) {
    return 'Service is temporarily busy. Please try again in a few minutes.';
  }
  return raw;
}

export type PurchaseOutcome = {
  state: 'succeeded' | 'pending' | 'failed';
  providerReference: string | null;
  providerStatus: string;
  message: string;
  customerMessage: string;
  isProviderBalanceIssue: boolean;
  token?: string | null;
  pins?: string | null;
  httpStatus: number;
};

export async function submitMegadata4uPurchase(
  endpointPath: '/api/data/' | '/api/topup/' | '/api/cablesub/' | '/api/billpayment/' | '/api/epin/',
  payload: Record<string, unknown>,
): Promise<PurchaseOutcome> {
  // Never auto-retry a purchase POST to prevent double orders.
  const result = await callMegadata4u(endpointPath, {
    method: 'POST',
    body: payload,
    timeoutMs: PURCHASE_TIMEOUT_MS,
  });

  if (result.networkError || result.timedOut) {
    return {
      state: 'pending',
      providerReference: null,
      providerStatus: result.timedOut ? 'timeout' : 'network_ambiguous',
      message: result.error || 'Provider response delayed. Order is marked pending for safe reconciliation.',
      customerMessage: 'Your order is being processed. Please check back in a few minutes.',
      isProviderBalanceIssue: false,
      httpStatus: result.status,
    };
  }

  const data = result.data || {};
  const rawStatus = String(data['Status'] ?? data['status'] ?? '').trim().toLowerCase();
  const providerReference =
    typeof data['ident'] === 'string' && data['ident'].trim()
      ? data['ident'].trim()
      : data['id'] !== undefined
        ? String(data['id'])
        : null;
  const apiMessage = extractProviderMessage(data);

  // Log actionable provider diagnostics without logging credentials, PINs, or purchase payloads.
  // Redact long numeric identifiers in case a provider includes one in its message.
  if (!result.ok || ['failed', 'error', 'reversed'].includes(rawStatus)) {
    const diagnosticMessage = (apiMessage || result.error || 'Provider returned no error message.')
      .replace(/\b\d{7,}\b/g, '[redacted-number]')
      .slice(0, 180);
    console.warn('[VTU provider] purchase failed or needs investigation', {
      endpointPath,
      httpStatus: result.status,
      providerStatus: rawStatus || null,
      timedOut: Boolean(result.timedOut),
      networkError: Boolean(result.networkError),
      message: diagnosticMessage,
    });
  }

  const token =
    typeof data['token'] === 'string' && data['token'].trim()
      ? data['token'].trim()
      : typeof data['Token'] === 'string' && data['Token'].trim()
        ? data['Token'].trim()
        : null;
  const pins =
    typeof data['pins'] === 'string' && data['pins'].trim()
      ? data['pins'].trim()
      : typeof data['pin'] === 'string' && data['pin'].trim()
        ? data['pin'].trim()
        : null;

  const balanceIssue =
    result.status === 402 ||
    isProviderBalanceMessage(apiMessage) ||
    isProviderBalanceMessage(result.error);

  if (!result.ok) {
    // Definitive 4xx rejections did not fulfill the order; 5xx could be ambiguous.
    const definitiveFailure = result.status >= 400 && result.status < 500;
    const state = definitiveFailure ? 'failed' : 'pending';
    const internalMessage =
      apiMessage ||
      result.error ||
      (definitiveFailure ? 'Provider rejected the request.' : 'Order status is awaiting confirmation.');
    return {
      state,
      providerReference,
      providerStatus: rawStatus || `http_${result.status}`,
      message: internalMessage,
      customerMessage: sanitizeCustomerProviderMessage(internalMessage, state),
      isProviderBalanceIssue: balanceIssue,
      httpStatus: result.status,
    };
  }

  if (rawStatus === 'successful' || rawStatus === 'success' || rawStatus === 'completed') {
    clearMegadata4uUserCache();
    const internalMessage = apiMessage || 'Order fulfilled successfully.';
    return {
      state: 'succeeded',
      providerReference,
      providerStatus: rawStatus,
      message: internalMessage,
      customerMessage: sanitizeCustomerProviderMessage(internalMessage, 'succeeded'),
      isProviderBalanceIssue: false,
      token,
      pins,
      httpStatus: result.status,
    };
  }

  if (rawStatus === 'failed' || rawStatus === 'error' || rawStatus === 'reversed') {
    const internalMessage = apiMessage || 'Provider reported that the order failed.';
    return {
      state: 'failed',
      providerReference,
      providerStatus: rawStatus,
      message: internalMessage,
      customerMessage: sanitizeCustomerProviderMessage(internalMessage, 'failed'),
      isProviderBalanceIssue: balanceIssue,
      httpStatus: result.status,
    };
  }

  const internalMessage = apiMessage || 'Order submitted and currently processing.';
  return {
    state: 'pending',
    providerReference,
    providerStatus: rawStatus || 'processing',
    message: internalMessage,
    customerMessage: sanitizeCustomerProviderMessage(internalMessage, 'pending'),
    isProviderBalanceIssue: balanceIssue,
    token,
    pins,
    httpStatus: result.status,
  };
}
