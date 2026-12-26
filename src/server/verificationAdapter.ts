import net from 'net';
import { desc } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { apiConfigurations } from '../db/schema.ts';
import { decryptSecret, isPersistentEncryptionKeyConfigured, maskIdentifier } from './crypto.ts';
import { redactValue } from './redact.ts';
import { stripReservedMappingKeys } from './virtualPricing.ts';

export type ProviderEnvironment = 'mock' | 'sandbox' | 'live';
export type AuthHeaderType = 'bearer' | 'x-api-key' | 'api-key' | 'custom';

export interface EndpointMappingEntry {
  path: string; // Relative path from baseUrl, e.g. /v1/nin/verify
  method?: 'POST' | 'GET';
  fieldMap?: Record<string, string>; // Maps our field name -> provider payload key
}

export interface ResolvedProviderConfig {
  id: number | null;
  providerName: string;
  baseUrl: string;
  apiKey: string | null;
  apiKeyLast4: string | null;
  authHeaderType: AuthHeaderType;
  authHeaderName: string;
  endpointMappings: Record<string, EndpointMappingEntry>;
  environment: ProviderEnvironment;
  configuredEnvironment: ProviderEnvironment;
  keyMissingInLiveMode: boolean;
  timeoutMs: number;
  maxRetries: number;
  isEnabled: boolean;
  keyNeedsResave: boolean;
  encryptionKeyConfigured: boolean;
  source: 'database' | 'environment' | 'default_mock';
}

export interface AdapterVerificationInput {
  serviceCode: string;
  providerOperation: string;
  reference: string;
  fields: Record<string, string>;
  slipType?: string;
  verificationMethod?: string;
}

export interface AdapterVerificationResult {
  outcome: 'succeeded' | 'failed' | 'needs_reconciliation';
  environment: ProviderEnvironment;
  isMockResult: boolean;
  httpStatus: number;
  endpointPath: string;
  durationMs: number;
  providerReference: string | null;
  providerStatus: string;
  authorizedData?: Record<string, string | boolean>;
  errorCode?: string;
  errorMessage?: string;
  rawRedactedForLog: Record<string, unknown>;
}

function isBlockedHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower === '0.0.0.0' || lower.endsWith('.local') || lower.endsWith('.internal')) {
    return true;
  }
  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const parts = lower.split('.').map(Number);
    if (parts[0] === 127 || parts[0] === 10 || parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
  }
  if (ipVersion === 6) {
    if (lower === '::1' || lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) {
      return true;
    }
  }
  return false;
}

export function validateProviderBaseUrl(rawUrl: string): { valid: boolean; reason?: string; normalized?: string } {
  if (!rawUrl.trim()) return { valid: true, normalized: '' };
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') {
      return { valid: false, reason: 'Provider API base URL must use HTTPS.' };
    }
    if (isBlockedHostname(parsed.hostname)) {
      return { valid: false, reason: 'Private, loopback, or metadata hosts are not allowed for provider API URLs.' };
    }
    return { valid: true, normalized: parsed.origin + parsed.pathname.replace(/\/+$/, '') };
  } catch {
    return { valid: false, reason: 'Provider API base URL is not a valid URL.' };
  }
}

// Safely join baseUrl and relative path, preventing double /v1/v1 or missing leading slash
export function joinProviderUrl(baseUrlNormalized: string, rawPath: string): string {
  const base = baseUrlNormalized.replace(/\/+$/, '');
  let rel = rawPath.trim();
  if (!rel.startsWith('/')) rel = `/${rel}`;
  if (base.endsWith('/api/v1') && rel.startsWith('/api/v1/')) {
    rel = rel.slice('/api/v1'.length);
  } else if (base.endsWith('/v1') && rel.startsWith('/v1/')) {
    rel = rel.slice('/v1'.length);
  }
  return `${base}${rel}`;
}

const SNAKE_FIELD_ALIASES: Record<string, string[]> = {
  trackingId: ['tracking_id'],
  firstName: ['first_name', 'firstname'],
  lastName: ['last_name', 'surname'],
  middleName: ['middle_name', 'middlename'],
  dateOfBirth: ['date_of_birth', 'birthdate'],
  fullName: ['full_name'],
  phone: ['phone_number'],
  rcNumber: ['rc_number'],
  modificationField: ['modification_field'],
  newValue: ['new_value'],
  validationType: ['validation_type'],
};

export function buildProviderAuthHeaders(config: ResolvedProviderConfig): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (!config.apiKey) return headers;

  if (config.authHeaderType === 'bearer') {
    headers['Authorization'] = `Bearer ${config.apiKey}`;
  } else if (config.authHeaderType === 'x-api-key') {
    headers['X-API-KEY'] = config.apiKey;
  } else if (config.authHeaderType === 'api-key') {
    headers['api-key'] = config.apiKey;
  } else {
    const customName = (config.authHeaderName || 'X-API-KEY').trim();
    headers[customName] = config.apiKey;
  }
  return headers;
}

export async function getActiveProviderConfig(): Promise<ResolvedProviderConfig> {
  const envBaseUrl = process.env['API_BASE_URL']?.trim() || '';
  const envApiKey = process.env['API_SECRET_KEY']?.trim() || '';
  const envMode = process.env['API_ENVIRONMENT']?.trim().toLowerCase();
  const envName = process.env['API_PROVIDER_NAME']?.trim() || 'Hubbu';

  const [dbRow] = await db.select().from(apiConfigurations).orderBy(desc(apiConfigurations.id)).limit(1);

  const encryptionKeyConfigured = isPersistentEncryptionKeyConfigured();

  if (!dbRow) {
    const requestedEnv: ProviderEnvironment =
      envMode === 'live' ? 'live' : envMode === 'sandbox' ? 'sandbox' : 'mock';
    const keyMissingInLiveMode = requestedEnv !== 'mock' && (!envBaseUrl || !envApiKey);
    return {
      id: null,
      providerName: envName,
      baseUrl: envBaseUrl,
      apiKey: envApiKey || null,
      apiKeyLast4: envApiKey ? envApiKey.slice(-4) : null,
      authHeaderType: 'bearer',
      authHeaderName: 'Authorization',
      endpointMappings: {},
      environment: requestedEnv,
      configuredEnvironment: requestedEnv,
      keyMissingInLiveMode,
      timeoutMs: Number(process.env['API_TIMEOUT_MS'] || 15000),
      maxRetries: 1,
      isEnabled: true,
      keyNeedsResave: false,
      encryptionKeyConfigured,
      source: envApiKey ? 'environment' : 'default_mock',
    };
  }

  const decryptedKey = decryptSecret(dbRow.apiKeyEncrypted);
  const keyNeedsResave = Boolean(dbRow.apiKeyEncrypted) && !decryptedKey && !envApiKey;
  const resolvedKey = decryptedKey || envApiKey || null;
  const resolvedUrl = dbRow.baseUrl?.trim() || envBaseUrl;
  const requestedEnv: ProviderEnvironment =
    dbRow.environment === 'live' || dbRow.environment === 'sandbox' ? dbRow.environment : 'mock';

  // Never silently downgrade live/sandbox mode to mock mode when credentials are missing.
  const effectiveEnv: ProviderEnvironment = requestedEnv;
  const keyMissingInLiveMode = requestedEnv !== 'mock' && (!resolvedUrl || !resolvedKey);

  const rawHeaderType = (dbRow.authHeaderType || 'bearer').toLowerCase();
  const authHeaderType: AuthHeaderType =
    rawHeaderType === 'x-api-key' || rawHeaderType === 'api-key' || rawHeaderType === 'custom'
      ? rawHeaderType
      : 'bearer';

  const endpointMappings = stripReservedMappingKeys<EndpointMappingEntry>(dbRow.endpointMappingsJson);

  return {
    id: dbRow.id,
    providerName: dbRow.providerName || envName,
    baseUrl: resolvedUrl,
    apiKey: resolvedKey,
    apiKeyLast4: dbRow.apiKeyLast4 || (envApiKey ? envApiKey.slice(-4) : null),
    authHeaderType,
    authHeaderName: dbRow.authHeaderName || 'Authorization',
    endpointMappings,
    environment: effectiveEnv,
    configuredEnvironment: requestedEnv,
    keyMissingInLiveMode,
    timeoutMs: Math.min(Math.max(dbRow.timeoutMs || 15000, 3000), 30000),
    maxRetries: Math.min(Math.max(dbRow.maxRetries ?? 1, 0), 2),
    isEnabled: dbRow.isEnabled,
    keyNeedsResave,
    encryptionKeyConfigured,
    source: decryptedKey ? 'database' : envApiKey ? 'environment' : 'default_mock',
  };
}

// =============================================================================
// ISOLATED MOCK TESTING ADAPTER
// Used ONLY when provider credentials & API endpoint mappings are not yet configured.
// Always labels results explicitly as mock testing data (never live NIMC/NIBSS/CAC).
// =============================================================================
const MOCK_TEST_RECORDS: Record<string, { fullName: string; dateOfBirth: string; gender: string; bank: string; phone: string }> = {
  '0': { fullName: 'Adebayo Chinedu Okafor', dateOfBirth: '1991-04-18', gender: 'Male', bank: 'Test Commercial Bank', phone: '0803****412' },
  '1': { fullName: 'Fatima Zainab Bello', dateOfBirth: '1994-09-22', gender: 'Female', bank: 'Sample Microfinance Bank', phone: '0809****881' },
  '2': { fullName: 'Chidinma Grace Eze', dateOfBirth: '1989-11-05', gender: 'Female', bank: 'Demo Trust Bank', phone: '0812****309' },
  '3': { fullName: 'Emeka Daniel Nwosu', dateOfBirth: '1996-01-30', gender: 'Male', bank: 'Example Savings Bank', phone: '0706****554' },
  '4': { fullName: 'Aisha Maryam Ibrahim', dateOfBirth: '1992-07-14', gender: 'Female', bank: 'Sandbox Bank Plc', phone: '0805****772' },
};

function runMockAdapter(input: AdapterVerificationInput): AdapterVerificationResult {
  const start = Date.now();
  const idValue = (
    input.fields['nin'] ||
    input.fields['bvn'] ||
    input.fields['rcNumber'] ||
    input.fields['trackingId'] ||
    input.fields['phone'] ||
    input.fields['identifier'] ||
    ''
  ).trim();

  if (idValue.endsWith('9999')) {
    return {
      outcome: 'failed',
      environment: 'mock',
      isMockResult: true,
      httpStatus: 404,
      endpointPath: `/mock/${input.providerOperation}`,
      durationMs: Math.max(12, Date.now() - start),
      providerReference: `MOCK-ERR-${input.reference.slice(-8)}`,
      providerStatus: 'MOCK_NOT_FOUND',
      errorCode: input.providerOperation.startsWith('bvn')
        ? 'INVALID_BVN'
        : input.providerOperation.startsWith('cac')
          ? 'INVALID_RC_NUMBER'
          : 'INVALID_NIN',
      errorMessage: 'Mock test: submitted identifier was not found (test numbers ending in 9999 simulate a failed lookup).',
      rawRedactedForLog: { mode: 'mock', operation: input.providerOperation, status: 'MOCK_NOT_FOUND' },
    };
  }

  if (idValue.endsWith('8888')) {
    return {
      outcome: 'needs_reconciliation',
      environment: 'mock',
      isMockResult: true,
      httpStatus: 504,
      endpointPath: `/mock/${input.providerOperation}`,
      durationMs: Math.max(18, Date.now() - start),
      providerReference: `MOCK-PEND-${input.reference.slice(-8)}`,
      providerStatus: 'MOCK_TIMEOUT_UNKNOWN',
      errorCode: 'PROVIDER_TIMEOUT',
      errorMessage: 'Mock test: request timed out with unknown status (test numbers ending in 8888 simulate timeout reconciliation).',
      rawRedactedForLog: { mode: 'mock', operation: input.providerOperation, status: 'MOCK_TIMEOUT_UNKNOWN' },
    };
  }

  const lastDigit = idValue.slice(-1);
  const sampleKey = String(Number(lastDigit || '0') % 5 || 0);
  const sample = MOCK_TEST_RECORDS[sampleKey] ?? MOCK_TEST_RECORDS['0'];
  const masked = input.providerOperation === 'cac.verify' ? idValue.toUpperCase() : maskIdentifier(idValue);

  let authorizedData: Record<string, string | boolean>;
  if (input.providerOperation === 'cac.verify') {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      rcNumber: idValue.toUpperCase(),
      companyName: 'Sample Verified Ventures Limited',
      companyType: 'Private Company Limited by Shares',
      registrationStatus: 'ACTIVE_MOCK',
      verificationStatus: 'VERIFIED_MOCK',
      referenceNote: 'Synthetic CAC test payload. Connect your live Hubbu/provider endpoint in Admin > API Management.',
    };
  } else if (input.providerOperation === 'nin.modification' || input.providerOperation === 'bvn.modification') {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: masked,
      modificationField: input.fields['modificationField'] || 'Data Update',
      requestStatus: 'SUBMITTED_MOCK',
      trackingNote: 'Modification request logged in mock testing mode. Connect your provider endpoint to submit live requests.',
    };
  } else if (input.providerOperation === 'nin.info_match' || input.providerOperation === 'bvn.info_match') {
    const submittedName = (input.fields['fullName'] || '').trim().toLowerCase();
    const submittedDob = (input.fields['dateOfBirth'] || '').trim();
    const nameMatch = submittedName.length > 0 && sample.fullName.toLowerCase().includes(submittedName.split(' ')[0]);
    const dobMatch = submittedDob === sample.dateOfBirth;
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: masked,
      fullNameMatch: nameMatch,
      dobMatch,
      verificationStatus: nameMatch || dobMatch ? 'PARTIAL_OR_MATCHED_MOCK' : 'MISMATCH_MOCK',
      referenceNote: 'Configure your live API documentation & endpoint paths in Admin > API Management.',
    };
  } else if (input.providerOperation === 'nin.validation') {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: masked,
      validationType: input.fields['validationType'] || 'No Record Found',
      requestStatus: 'VALIDATED_MOCK',
      trackingNote: 'Validation check completed in mock testing mode. Connect your Hubbu endpoint path in Admin Console → API Management.',
    };
  } else if (input.providerOperation === 'nin.personalisation' || input.providerOperation === 'ipe.clearance') {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: masked,
      requestStatus: 'SUBMITTED_MOCK',
      policyNote: 'Non-refundable service fee acknowledged at submission.',
      trackingNote: 'Tracking ID submitted in mock testing mode. Connect your live Hubbu endpoint path to process real requests.',
    };
  } else if (input.providerOperation === 'bvn.retrieval') {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: maskIdentifier('22200014821'),
      fullName: input.fields['fullName'] || sample.fullName,
      enrollmentBank: sample.bank,
      verificationStatus: 'RETRIEVED_MOCK',
      referenceNote: 'Synthetic test payload. Do not treat as a live BVN retrieval.',
    };
  } else if (input.providerOperation === 'bvn.verify') {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: masked,
      fullName: sample.fullName,
      dateOfBirth: sample.dateOfBirth,
      phoneMasked: sample.phone,
      enrollmentBank: sample.bank,
      verificationStatus: 'VERIFIED_MOCK',
      referenceNote: 'Synthetic test payload. Do not treat as a live BVN verification.',
    };
  } else {
    authorizedData = {
      verificationMode: 'MOCK TESTING MODE (Not Live)',
      maskedId: masked,
      slipType: (input.slipType || 'standard').toUpperCase(),
      verificationMethod: input.verificationMethod || 'nin',
      fullName: sample.fullName,
      dateOfBirth: sample.dateOfBirth,
      gender: sample.gender,
      verificationStatus: 'VERIFIED_MOCK',
      referenceNote: 'Synthetic test payload. Do not treat as a live NIN verification.',
    };
  }

  return {
    outcome: 'succeeded',
    environment: 'mock',
    isMockResult: true,
    httpStatus: 200,
    endpointPath: `/mock/${input.providerOperation}`,
    durationMs: Math.max(24, Date.now() - start),
    providerReference: `MOCK-${input.reference.slice(-8)}`,
    providerStatus: 'MOCK_TEST_MODE_OK',
    authorizedData,
    rawRedactedForLog: {
      mode: 'mock',
      operation: input.providerOperation,
      maskedIdentifier: masked,
      status: 'MOCK_TEST_MODE_OK',
    },
  };
}

// Extract authorized identity & slip fields from a provider JSON response (supports Hubbu nested data.result.user_data)
export function extractSafeProviderFields(payload: unknown): Record<string, string | boolean> {
  const root = (payload && typeof payload === 'object' ? payload : {}) as Record<string, unknown>;
  const data = (root['data'] && typeof root['data'] === 'object'
    ? root['data']
    : root['result'] && typeof root['result'] === 'object'
      ? root['result']
      : root) as Record<string, unknown>;
  const resultObj = (data['result'] && typeof data['result'] === 'object' ? data['result'] : {}) as Record<string, unknown>;
  const userData = (
    resultObj['user_data'] && typeof resultObj['user_data'] === 'object'
      ? resultObj['user_data']
      : data['user_data'] && typeof data['user_data'] === 'object'
        ? data['user_data']
        : {}
  ) as Record<string, unknown>;

  const sources: Record<string, unknown>[] = [userData, resultObj, data, root];

  const pickString = (...keys: string[]): string | null => {
    for (const src of sources) {
      for (const k of keys) {
        const val = src[k];
        if (typeof val === 'string' && val.trim()) {
          return val.trim().slice(0, 300);
        }
      }
    }
    return null;
  };

  const allowedFlatKeys = [
    'status',
    'message',
    'firstName',
    'first_name',
    'firstname',
    'lastName',
    'last_name',
    'surname',
    'middleName',
    'middle_name',
    'middlename',
    'fullName',
    'full_name',
    'gender',
    'dateOfBirth',
    'date_of_birth',
    'birthdate',
    'birthstate',
    'birthlga',
    'phone',
    'telephoneno',
    'phone_number',
    'address',
    'residence_AdressLine1',
    'residence_Town',
    'residenceAddress',
    'state',
    'residence_state',
    'stateOfOrigin',
    'self_origin_state',
    'lga',
    'residence_lga',
    'lgaOfOrigin',
    'self_origin_lga',
    'trackingId',
    'tracking_id',
    'companyName',
    'company_name',
    'rcNumber',
    'rc_number',
    'enrollmentBank',
    'enrollment_bank',
    'vnin',
    'reference',
    'transaction_id',
  ];

  const extracted: Record<string, string | boolean> = {};
  for (const src of [data, resultObj, userData]) {
    for (const key of allowedFlatKeys) {
      const val = src[key];
      if (typeof val === 'string' && val.trim()) {
        extracted[key] = val.trim().slice(0, 300);
      } else if (typeof val === 'boolean') {
        extracted[key] = val;
      }
    }
  }

  // Ensure canonical fullName & masked phone if nested surname/firstname returned by Hubbu
  if (!extracted['fullName'] && !extracted['full_name']) {
    const parts = [
      pickString('surname', 'lastName', 'last_name'),
      pickString('firstname', 'firstName', 'first_name'),
      pickString('middlename', 'middleName', 'middle_name'),
    ].filter(Boolean);
    if (parts.length > 0) extracted['fullName'] = parts.join(' ');
  }

  const verifMeta = resultObj['verification'] as Record<string, unknown> | undefined;
  if (verifMeta && typeof verifMeta['response_code'] === 'string' && verifMeta['response_code'].trim()) {
    extracted['responseCode'] = verifMeta['response_code'].trim();
  }

  // Capture provider-supplied official PDF slip (base64) or slip URL.
  // Providers may nest these fields under data/result/response/user_data; walk
  // bounded JSON objects instead of only checking a handful of hard-coded levels.
  const responseQueue: Array<{ value: unknown; depth: number }> = [
    { value: root, depth: 0 },
    { value: data, depth: 0 },
    { value: resultObj, depth: 0 },
    { value: userData, depth: 0 },
  ];
  const visitedResponseNodes = new Set<object>();
  let pdfCandidate: string | null = null;
  let urlCandidate: string | null = null;
  const pdfKeys = new Set(['pdf_base64', 'slip_base64', 'pdf_data', 'slip_data', 'pdf', 'pdfbase64', 'slipbase64', 'base64_pdf']);
  const urlKeys = new Set(['download_url', 'pdf_url', 'slip_url', 'downloadurl', 'pdfurl', 'slipurl', 'document_url', 'documenturl']);
  while (responseQueue.length) {
    const current = responseQueue.shift()!;
    if (current.depth > 8 || !current.value || typeof current.value !== 'object') continue;
    if (visitedResponseNodes.has(current.value as object)) continue;
    visitedResponseNodes.add(current.value as object);
    if (Array.isArray(current.value)) {
      for (const child of current.value) responseQueue.push({ value: child, depth: current.depth + 1 });
      continue;
    }
    const node = current.value as Record<string, unknown>;
    for (const [rawKey, value] of Object.entries(node)) {
      const key = rawKey.toLowerCase().replace(/[\s-]/g, '_');
      const compactKey = key.replace(/_/g, '');
      if (!pdfCandidate && typeof value === 'string' && (pdfKeys.has(key) || pdfKeys.has(compactKey))) {
        const candidate = value.trim().replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
        // Permit the base64 representation of a PDF up to the existing 14 MB
        // decoded-payload limit. Actual PDF signature/size validation happens
        // again before serving the document to the customer.
        if (candidate.length > 32 && candidate.length <= 19_000_000 && /^[A-Za-z0-9+/]*={0,2}$/.test(candidate)) {
          pdfCandidate = candidate;
        }
      }
      if (!urlCandidate && typeof value === 'string' && (urlKeys.has(key) || urlKeys.has(compactKey))) {
        if (value.trim().startsWith('https://') && value.trim().length <= 1000) urlCandidate = value.trim();
      }
      if (value && typeof value === 'object') responseQueue.push({ value, depth: current.depth + 1 });
    }
    if (pdfCandidate && urlCandidate) break;
  }
  if (pdfCandidate) extracted['pdfBase64'] = pdfCandidate;
  if (urlCandidate) extracted['slipUrl'] = urlCandidate;

  const nestedResultData = (
    resultObj['data'] && typeof resultObj['data'] === 'object' ? resultObj['data'] : {}
  ) as Record<string, unknown>;
  const photoCandidate =
    userData['photo'] ||
    userData['image'] ||
    nestedResultData['photo'] ||
    data['photo'] ||
    data['image'] ||
    data['photo_base64'];
  if (typeof photoCandidate === 'string' && photoCandidate.trim().length > 32 && photoCandidate.length <= 2_000_000) {
    extracted['photoBase64'] = photoCandidate.trim();
  }

  if (Object.keys(extracted).length === 0) {
    extracted['verificationStatus'] = 'PROVIDER_RESPONSE_RECEIVED';
  }
  return extracted;
}

// Strict SSRF-safe validation for fetching a slip download URL returned by Hubbu (must match configured provider host)
export function validateProviderDownloadUrl(rawUrl: string, configuredBaseUrl: string): string | null {
  try {
    const target = new URL(rawUrl.trim());
    if (target.protocol !== 'https:') return null;
    if (isBlockedHostname(target.hostname)) return null;
    if (!configuredBaseUrl) return null;
    const base = new URL(configuredBaseUrl.trim());
    const baseHost = base.hostname.toLowerCase();
    const targetHost = target.hostname.toLowerCase();
    const sameOrSubdomain = targetHost === baseHost || targetHost.endsWith(`.${baseHost}`);
    if (!sameOrSubdomain) return null;
    return target.toString();
  } catch {
    return null;
  }
}

// =============================================================================
// LIVE / SANDBOX CONFIGURABLE ADAPTER
// Strictly uses admin-configured HTTPS base URL, auth header, and endpoint path
// copied from your provider's official documentation (e.g. hubbu.com.ng/developer-api).
// Never guesses undocumented endpoints.
// =============================================================================
async function runConfiguredProviderAdapter(
  config: ResolvedProviderConfig,
  input: AdapterVerificationInput,
): Promise<AdapterVerificationResult> {
  const start = Date.now();
  const baseValidation = validateProviderBaseUrl(config.baseUrl);
  if (!baseValidation.valid || !baseValidation.normalized) {
    return {
      outcome: 'failed',
      environment: config.environment,
      isMockResult: false,
      httpStatus: 0,
      endpointPath: '/unconfigured',
      durationMs: Date.now() - start,
      providerReference: null,
      providerStatus: 'INVALID_BASE_URL',
      errorCode: 'API_CONFIG_INVALID',
      errorMessage: baseValidation.reason || 'API base URL is invalid.',
      rawRedactedForLog: { error: 'INVALID_BASE_URL' },
    };
  }

  // Hubbu's published OpenAPI defines these verification paths and payloads.
  // Use these documented defaults when an admin has not overridden the route.
  const hubbuDefaults: Record<string, EndpointMappingEntry> = {
    'nin.verify': { path: '/nin/verify', method: 'POST' },
    'bvn.verify': { path: '/bvn/verify', method: 'POST' },
  };
  const mapping =
    config.endpointMappings[input.providerOperation] ||
    (config.providerName.trim().toLowerCase() === 'hubbu' ? hubbuDefaults[input.providerOperation] : undefined);
  if (!mapping || !mapping.path || !mapping.path.trim().startsWith('/')) {
    return {
      outcome: 'failed',
      environment: config.environment,
      isMockResult: false,
      httpStatus: 501,
      endpointPath: `/unmapped/${input.providerOperation}`,
      durationMs: Date.now() - start,
      providerReference: null,
      providerStatus: 'ENDPOINT_MAPPING_REQUIRED',
      errorCode: 'PROVIDER_ADAPTER_NOT_MAPPED',
      errorMessage: 'This service is temporarily unavailable. Please try again shortly.',
      rawRedactedForLog: {
        providerName: config.providerName,
        environment: config.environment,
        operation: input.providerOperation,
        status: 'ENDPOINT_MAPPING_REQUIRED',
      },
    };
  }

  const cleanPath = mapping.path.trim().startsWith('/') ? mapping.path.trim() : `/${mapping.path.trim()}`;
  const method = mapping.method === 'GET' ? 'GET' : 'POST';
  const targetUrl = joinProviderUrl(baseValidation.normalized, cleanPath);
  const payload: Record<string, string> = {};
  const isHubbu = config.providerName.trim().toLowerCase() === 'hubbu';
  if (isHubbu && input.providerOperation === 'nin.verify') {
    const hubbuMethod =
      input.verificationMethod === 'phone' ? 'phone' :
      input.verificationMethod === 'tracking_id' ? 'tracking' :
      input.verificationMethod === 'demographic' ? 'demo' : 'nin';
    payload['method'] = hubbuMethod;
    if (hubbuMethod === 'nin') payload['nin'] = input.fields['nin'] || '';
    if (hubbuMethod === 'phone') payload['phone'] = input.fields['phone'] || '';
    if (hubbuMethod === 'tracking') payload['tracking_id'] = input.fields['trackingId'] || input.fields['tracking_id'] || '';
    if (hubbuMethod === 'demo') {
      payload['first_name'] = input.fields['firstName'] || input.fields['first_name'] || '';
      payload['last_name'] = input.fields['lastName'] || input.fields['last_name'] || '';
      const dob = input.fields['dateOfBirth'] || input.fields['dob'] || '';
      const isoDob = dob.match(/^\d{4}-\d{2}-\d{2}$/)
        ? dob
        : '';
      payload['dob'] = isoDob
        ? isoDob.slice(8, 10) + '-' + isoDob.slice(5, 7) + '-' + isoDob.slice(0, 4)
        : dob;
      payload['gender'] = (input.fields['gender'] || '').toUpperCase();
    }
    if (input.slipType) payload['slip_type'] = input.slipType;
  } else if (isHubbu && input.providerOperation === 'bvn.verify') {
    payload['bvn'] = input.fields['bvn'] || '';
    if (input.slipType) payload['slip_type'] = input.slipType;
  } else {
    for (const [ourKey, value] of Object.entries(input.fields)) {
      const mappedKey = mapping.fieldMap?.[ourKey];
      if (mappedKey) {
        payload[mappedKey] = value;
      } else {
        payload[ourKey] = value;
        const aliases = SNAKE_FIELD_ALIASES[ourKey];
        if (aliases) {
          for (const alias of aliases) {
            if (payload[alias] === undefined) payload[alias] = value;
          }
        }
      }
    }
    if (input.slipType && !payload['slip_type']) payload['slip_type'] = input.slipType;
    if (input.slipType && !payload['type']) payload['type'] = input.slipType;
    if (input.verificationMethod && !payload['verification_method']) payload['verification_method'] = input.verificationMethod;
    if (input.verificationMethod && !payload['method']) payload['method'] = input.verificationMethod;
    payload['reference'] = input.reference;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);

  try {
    const fetchUrl =
      method === 'GET'
        ? `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}${new URLSearchParams(payload).toString()}`
        : targetUrl;

    const response = await fetch(fetchUrl, {
      method,
      headers: buildProviderAuthHeaders(config),
      body: method === 'POST' ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
    });

    const durationMs = Date.now() - start;
    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    // Handle direct binary PDF slip response from provider
    if (response.ok && contentType.includes('application/pdf')) {
      const buf = Buffer.from(await response.arrayBuffer());
      const validPdf = buf.length > 16 && buf.length <= 10_000_000 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
      return {
        outcome: 'succeeded',
        environment: config.environment,
        isMockResult: false,
        httpStatus: response.status,
        endpointPath: cleanPath,
        durationMs,
        providerReference: input.reference,
        providerStatus: 'VERIFIED_PDF',
        authorizedData: validPdf
          ? {
              verificationStatus: 'VERIFIED',
              slipType: (input.slipType || 'standard').toUpperCase(),
              verificationMethod: input.verificationMethod || 'nin',
              pdfBase64: buf.toString('base64'),
            }
          : {
              verificationStatus: 'VERIFIED',
              slipType: (input.slipType || 'standard').toUpperCase(),
            },
        rawRedactedForLog: { contentType: 'application/pdf', bytes: buf.length, status: 'VERIFIED_PDF' },
      };
    }

    const textBody = await response.text();
    let parsedBody: Record<string, unknown> = {};
    try {
      parsedBody = textBody ? (JSON.parse(textBody) as Record<string, unknown>) : {};
    } catch {
      parsedBody = { rawStatus: response.statusText };
    }

    const dataNode = parsedBody['data'] as Record<string, unknown> | undefined;
    const resultNode = dataNode?.['result'] as Record<string, unknown> | undefined;
    const providerRef = String(
      resultNode?.['transaction_id'] ||
        dataNode?.['transaction_id'] ||
        dataNode?.['reference'] ||
        parsedBody['reference'] ||
        input.reference,
    );

    if (!response.ok) {
      const codeStr = String(parsedBody['code'] || '').toUpperCase();
      const rawMsg = String(parsedBody['message'] || parsedBody['error'] || `Provider returned HTTP ${response.status}`);
      let errorCode = 'PROVIDER_ERROR';
      let errorMessage = rawMsg;

      if (response.status === 402 || codeStr === 'INSUFFICIENT_BALANCE' || /insufficient.*balance|low.*wallet|deposit|fund.*account/i.test(rawMsg)) {
        errorCode = 'PROVIDER_INSUFFICIENT_BALANCE';
        errorMessage = 'Service is temporarily busy. Please try again in a few minutes.';
      } else if (response.status === 401 || response.status === 403) {
        errorCode = 'PROVIDER_AUTH_ERROR';
        errorMessage = 'Service is temporarily unavailable. Please try again in a few minutes.';
      } else if (response.status === 404 || response.status === 405) {
        errorCode = 'PROVIDER_ENDPOINT_ERROR';
        errorMessage = 'Service is temporarily unavailable. Please try again in a few minutes.';
      } else if (/hubbu|api\s*key|token|balance|wallet|deposit/i.test(rawMsg)) {
        errorMessage = 'Service is temporarily busy. Please try again in a few minutes.';
      }

      return {
        outcome: response.status >= 500 ? 'needs_reconciliation' : 'failed',
        environment: config.environment,
        isMockResult: false,
        httpStatus: response.status,
        endpointPath: cleanPath,
        durationMs,
        providerReference: providerRef,
        providerStatus: `HTTP_${response.status}`,
        errorCode,
        errorMessage,
        rawRedactedForLog: redactValue(parsedBody) as Record<string, unknown>,
      };
    }

    const statusStr = String(parsedBody['status'] ?? '').toLowerCase();
    const nestedDataStatus = String(dataNode?.['status'] ?? '').toLowerCase();
    const nestedResultStatus = String(resultNode?.['status'] ?? '').toLowerCase();
    const asyncStatuses = new Set(['pending', 'processing', 'queued', 'submitted', 'accepted', 'in_progress']);
    const isAsyncPending =
      response.status === 202 ||
      asyncStatuses.has(statusStr) ||
      asyncStatuses.has(nestedDataStatus) ||
      asyncStatuses.has(nestedResultStatus);
    const isExplicitFailure =
      statusStr === 'false' ||
      statusStr === 'error' ||
      statusStr === 'failed' ||
      parsedBody['success'] === false ||
      dataNode?.['success'] === false ||
      resultNode?.['success'] === false;
    const hasExplicitSuccess =
      parsedBody['status'] === true ||
      statusStr === 'success' ||
      statusStr === 'true' ||
      statusStr === 'ok' ||
      parsedBody['success'] === true ||
      dataNode?.['success'] === true ||
      resultNode?.['success'] === true;

    if (isExplicitFailure) {
      const rawFailMsg = String(
        resultNode?.['message'] ||
          dataNode?.['message'] ||
          parsedBody['message'] ||
          'Provider could not verify the submitted details.',
      );
      const isInternal = /insufficient|low\s*(wallet|balance|fund)|fund\s*your|deposit|hubbu|megadata|api\s*key|token|secret|endpoint|unauthorized/i.test(rawFailMsg);
      const failMsg = isInternal ? 'Service is temporarily busy. Please try again in a few minutes.' : rawFailMsg;
      return {
        outcome: 'failed',
        environment: config.environment,
        isMockResult: false,
        httpStatus: response.status,
        endpointPath: cleanPath,
        durationMs,
        providerReference: providerRef,
        providerStatus: 'PROVIDER_FAILED',
        errorCode: isInternal ? 'PROVIDER_BUSY' : 'VERIFICATION_NOT_FOUND',
        errorMessage: failMsg,
        rawRedactedForLog: redactValue(parsedBody) as Record<string, unknown>,
      };
    }

    if (isAsyncPending) {
      return {
        outcome: 'needs_reconciliation',
        environment: config.environment,
        isMockResult: false,
        httpStatus: response.status,
        endpointPath: cleanPath,
        durationMs,
        providerReference: providerRef,
        providerStatus: 'SUBMITTED_PENDING',
        errorCode: 'PROVIDER_PENDING_PROCESSING',
        errorMessage: 'Your request has been submitted and is currently being processed. Check your history shortly for updates — you will not be charged twice.',
        rawRedactedForLog: redactValue(parsedBody) as Record<string, unknown>,
      };
    }

    if (!hasExplicitSuccess) {
      return {
        outcome: 'needs_reconciliation',
        environment: config.environment,
        isMockResult: false,
        httpStatus: response.status,
        endpointPath: cleanPath,
        durationMs,
        providerReference: providerRef,
        providerStatus: 'HTTP_200_SUCCESS_UNCONFIRMED',
        errorCode: 'PROVIDER_SUCCESS_NOT_CONFIRMED',
        errorMessage: 'The provider returned HTTP 200 but did not include an explicit success confirmation. No wallet charge was made. Confirm this reference with the provider before retrying.',
        rawRedactedForLog: redactValue(parsedBody) as Record<string, unknown>,
      };
    }

    const safeData = extractSafeProviderFields(parsedBody);
    if (input.slipType && !safeData['slipType']) safeData['slipType'] = input.slipType.toUpperCase();
    if (input.verificationMethod && !safeData['verificationMethod']) safeData['verificationMethod'] = input.verificationMethod;

    return {
      outcome: 'succeeded',
      environment: config.environment,
      isMockResult: false,
      httpStatus: response.status,
      endpointPath: cleanPath,
      durationMs,
      providerReference: providerRef,
      providerStatus: 'VERIFIED',
      authorizedData: safeData,
      rawRedactedForLog: redactValue(parsedBody) as Record<string, unknown>,
    };
  } catch (err) {
    const durationMs = Date.now() - start;
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    return {
      // A connection error can occur after the provider accepted the request. Treat it as
      // unknown rather than failed so customers are not invited to repeat a possibly completed lookup.
      outcome: 'needs_reconciliation',
      environment: config.environment,
      isMockResult: false,
      httpStatus: isTimeout ? 504 : 0,
      endpointPath: cleanPath,
      durationMs,
      providerReference: null,
      providerStatus: isTimeout ? 'TIMEOUT_UNKNOWN' : 'NETWORK_STATUS_UNKNOWN',
      errorCode: isTimeout ? 'PROVIDER_TIMEOUT' : 'PROVIDER_STATUS_UNKNOWN',
      errorMessage: isTimeout
        ? 'The provider request timed out before confirming status. Check status before retrying so you are not double-charged.'
        : 'The connection failed before the provider result could be confirmed. The request may have reached the provider; check its status before retrying. No wallet charge was made.',
      rawRedactedForLog: { error: isTimeout ? 'TIMEOUT' : 'NETWORK_ERROR' },
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchAllowlistedPdfFromUrl(rawUrl: string): Promise<Buffer | null> {
  const config = await getActiveProviderConfig();
  const safeUrl = validateProviderDownloadUrl(rawUrl, config.baseUrl);
  if (!safeUrl) return null;

  const parsePdfResponse = async (res: Response): Promise<Buffer | null> => {
    if (!res.ok) return null;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('application/json')) {
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      // Provider JSON can nest document fields several levels deep.
      const queue: Array<{ value: unknown; depth: number }> = [{ value: json, depth: 0 }];
      const seen = new Set<object>();
      while (queue.length) {
        const current = queue.shift()!;
        if (current.depth > 8 || !current.value || typeof current.value !== 'object') continue;
        if (seen.has(current.value as object)) continue;
        seen.add(current.value as object);
        if (Array.isArray(current.value)) {
          for (const child of current.value) queue.push({ value: child, depth: current.depth + 1 });
          continue;
        }
        const node = current.value as Record<string, unknown>;
        const b64 = node['pdf_base64'] ?? node['slip_base64'] ?? node['pdfBase64'] ?? node['slipBase64'] ?? node['base64_pdf'] ?? node['pdf'];
        if (typeof b64 === 'string' && b64.trim()) {
          const clean = b64.replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
          if (/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
            const buf = Buffer.from(clean, 'base64');
            if (buf.length > 16 && buf.length <= 14_000_000 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return buf;
          }
        }
        for (const child of Object.values(node)) {
          if (child && typeof child === 'object') queue.push({ value: child, depth: current.depth + 1 });
        }
      }
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 16 || buf.length > 14_000_000) return null;
    if (buf.subarray(0, 5).toString('ascii') !== '%PDF-') return null;
    return buf;
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(config.timeoutMs, 15000));
  try {
    const baseHeaders: Record<string, string> = config.apiKey
      ? { ...buildProviderAuthHeaders(config), Accept: 'application/pdf, application/json' }
      : { Accept: 'application/pdf, application/json' };

    const fetchFollowingSafeRedirects = async (sendAuth: boolean): Promise<Response | null> => {
      let currentUrl = safeUrl;
      let headers = { ...baseHeaders };
      const stripCredentials = () => {
        for (const key of Object.keys(headers)) {
          if (/^(authorization|x-api-key|api-key)$/i.test(key) || key.toLowerCase() === config.authHeaderName.toLowerCase()) delete headers[key];
        }
      };
      if (!sendAuth) stripCredentials();
      for (let hop = 0; hop <= 4; hop++) {
        const response = await fetch(currentUrl, {
          method: 'GET',
          headers,
          redirect: 'manual',
          signal: controller.signal,
        });
        if (![301, 302, 303, 307, 308].includes(response.status)) return response;
        const location = response.headers.get('location');
        if (!location || hop === 4) return null;
        let resolved: string;
        try {
          resolved = new URL(location, currentUrl).toString();
        } catch {
          return null;
        }
        const validated = validateProviderDownloadUrl(resolved, config.baseUrl);
        if (!validated) {
          console.warn('[official-slip] rejected unsafe redirect destination');
          return null;
        }
        if (new URL(validated).origin !== new URL(currentUrl).origin) stripCredentials();
        currentUrl = validated;
      }
      return null;
    };

    let res = await fetchFollowingSafeRedirects(true);
    if (res && (res.status === 401 || res.status === 403) && config.apiKey) {
      // Signed download URLs may reject API credentials; retry without credentials.
      res = await fetchFollowingSafeRedirects(false);
    }
    if (!res) return null;
    return await parsePdfResponse(res);
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchLiveProviderSlipPdf(params: {
  reference: string;
  providerReference: string | null;
  transactionId?: string | null;
  downloadUrl?: string | null;
  slipType?: string | null;
}): Promise<Buffer | null> {
  if (params.downloadUrl) {
    const fromUrl = await fetchAllowlistedPdfFromUrl(params.downloadUrl);
    if (fromUrl) return fromUrl;
  }

  const config = await getActiveProviderConfig();
  if (config.environment === 'mock' || !config.isEnabled || !config.apiKey) {
    console.warn('[official-slip] provider unavailable:', JSON.stringify({
      reason: config.environment === 'mock' ? 'mock_environment' : !config.isEnabled ? 'provider_disabled' : 'api_key_missing',
      configSource: config.source,
    }));
    return null;
  }

  const baseCheck = validateProviderBaseUrl(config.baseUrl);
  if (!baseCheck.valid || !baseCheck.normalized) {
    console.warn('[official-slip] invalid provider base URL:', baseCheck.reason || 'validation_failed');
    return null;
  }

  const isHubbu = config.providerName.trim().toLowerCase() === 'hubbu';
  // Hubbu OpenAPI: GET /api/v1/slips/download?file=<base64url-token>.
  // Use the documented default even if the admin mapping is missing or still
  // contains the stale POST method from the earlier UI configuration.
  const configuredMapping = config.endpointMappings['slips.download'];
  const mapping: EndpointMappingEntry | undefined = configuredMapping || (
    isHubbu ? { path: '/api/v1/slips/download', method: 'GET' } : undefined
  );
  if (!mapping || !mapping.path || !mapping.path.trim().startsWith('/')) {
    console.warn('[official-slip] endpoint mapping missing or invalid:', JSON.stringify({
      mappingPresent: Boolean(mapping),
      pathPresent: Boolean(mapping?.path),
    }));
    return null;
  }

  let cleanPath = mapping.path.trim();
  // The OpenAPI server base is /api/v1. Support both root-domain base URLs
  // and base URLs that already include /api/v1 without duplicating the prefix.
  if (isHubbu && cleanPath.replace(/\/+$/, '') === '/slips/download' && !baseCheck.normalized.replace(/\/+$/, '').endsWith('/api/v1')) {
    cleanPath = '/api/v1/slips/download';
  }
  // Hubbu's published spec is authoritative: the slips download operation is GET.
  const method = isHubbu ? 'GET' : mapping.method === 'GET' ? 'GET' : 'POST';
  const targetUrl = joinProviderUrl(baseCheck.normalized, cleanPath);

  // Hubbu requires the base64url token from the verification response's download_url.
  // Do not substitute our internal reference or provider transaction ID for this token.
  let fileToken = '';
  if (isHubbu && params.downloadUrl) {
    try {
      // Hubbu may return an absolute URL or a relative API URL in download_url.
      // Resolve relative URLs against the configured provider origin before reading
      // the documented file query token.
      const downloadUrl = new URL(params.downloadUrl, baseCheck.normalized + '/');
      fileToken = downloadUrl.searchParams.get('file') || '';
    } catch {
      fileToken = '';
    }
  }

  const referenceValue = params.providerReference || params.reference;
  const transactionIdValue = params.transactionId || params.providerReference || params.reference;
  const payload: Record<string, string> = isHubbu
    ? (fileToken ? { file: fileToken } : {})
    : {
        reference: referenceValue,
        transaction_id: transactionIdValue,
        slip_type: params.slipType || 'regular',
        type: params.slipType || 'regular',
      };

  if (isHubbu && !fileToken) {
    console.warn('[official-slip] Hubbu download requires the file token from download_url; token unavailable');
    return null;
  }

  // Honor custom mappings for non-Hubbu provider implementations.
  if (!isHubbu) {
    for (const [ourKey, providerKeyRaw] of Object.entries(mapping.fieldMap || {})) {
      const providerKey = providerKeyRaw.trim();
      const value = payload[ourKey];
      if (providerKey && value !== undefined) payload[providerKey] = value;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.min(config.timeoutMs, 15000));
  try {
    const fetchUrl =
      method === 'GET'
        ? `${targetUrl}${targetUrl.includes('?') ? '&' : '?'}${new URLSearchParams(payload).toString()}`
        : targetUrl;

    const reqHeaders: Record<string, string> = {
      ...buildProviderAuthHeaders(config),
      Accept: 'application/pdf, application/json',
    };
    if (method === 'GET') {
      delete reqHeaders['Content-Type'];
    }

    const response = await fetch(fetchUrl, {
      method,
      headers: reqHeaders,
      body: method === 'POST' ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      console.warn('[official-slip] provider endpoint returned non-success status:', JSON.stringify({
        status: response.status,
        method,
        path: cleanPath,
        contentType: response.headers.get('content-type') || '',
      }));
      return null;
    }
    const contentType = (response.headers.get('content-type') || '').toLowerCase();

    if (contentType.includes('application/pdf') || contentType.includes('application/octet-stream')) {
      const buf = Buffer.from(await response.arrayBuffer());
      if (buf.length > 16 && buf.length <= 14_000_000 && buf.subarray(0, 5).toString('ascii') === '%PDF-') {
        return buf;
      }
      console.warn('[official-slip] provider response declared PDF but did not contain a valid PDF signature:', JSON.stringify({
        status: response.status,
        contentType,
      }));
      return null;
    }

    const rawBytes = Buffer.from(await response.arrayBuffer());
    if (rawBytes.length > 16 && rawBytes.length <= 14_000_000 && rawBytes.subarray(0, 5).toString('ascii') === '%PDF-') {
      return rawBytes;
    }

    const text = rawBytes.toString('utf8').trim();
    const json = text.startsWith('{') || text.startsWith('[')
      ? (JSON.parse(text) as unknown)
      : null;
    const queue: Array<{ value: unknown; depth: number }> = json ? [{ value: json, depth: 0 }] : [];
    const seen = new Set<object>();
    while (queue.length) {
      const current = queue.shift()!;
      if (current.depth > 8 || !current.value || typeof current.value !== 'object') continue;
      if (seen.has(current.value as object)) continue;
      seen.add(current.value as object);
      if (Array.isArray(current.value)) {
        for (const child of current.value) queue.push({ value: child, depth: current.depth + 1 });
        continue;
      }
      const node = current.value as Record<string, unknown>;
      const b64 = node['pdf_base64'] ?? node['slip_base64'] ?? node['pdfBase64'] ?? node['slipBase64'] ?? node['base64_pdf'] ?? node['pdf'];
      if (typeof b64 === 'string' && b64.trim()) {
        const clean = b64.replace(/^data:application\/pdf;base64,/i, '').replace(/\s+/g, '');
        if (/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
          const buf = Buffer.from(clean, 'base64');
          if (buf.length > 16 && buf.length <= 14_000_000 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return buf;
        }
      }
      const url = node['download_url'] ?? node['pdf_url'] ?? node['slip_url'] ?? node['downloadUrl'] ?? node['pdfUrl'] ?? node['slipUrl'];
      if (typeof url === 'string' && url.trim().startsWith('https://')) {
        const fromUrl = await fetchAllowlistedPdfFromUrl(url.trim());
        if (fromUrl) return fromUrl;
      }
      for (const child of Object.values(node)) {
        if (child && typeof child === 'object') queue.push({ value: child, depth: current.depth + 1 });
      }
    }
    console.warn('[official-slip] provider endpoint returned an unrecognized PDF response:', JSON.stringify({
      status: response.status,
      contentType,
      bodyBytes: rawBytes.length,
      jsonParsed: text.startsWith('{'),
    }));
    return null;
  } catch (error) {
    console.warn('[official-slip] provider request failed:', error instanceof Error ? error.name : 'unknown_error');
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function executeVerificationRequest(
  input: AdapterVerificationInput,
): Promise<AdapterVerificationResult> {
  const config = await getActiveProviderConfig();

  if (!config.isEnabled) {
    return {
      outcome: 'failed',
      environment: config.environment,
      isMockResult: config.environment === 'mock',
      httpStatus: 503,
      endpointPath: '/disabled',
      durationMs: 0,
      providerReference: null,
      providerStatus: 'API_DISABLED',
      errorCode: 'SERVICE_UNAVAILABLE',
      errorMessage: 'Identity verification services are temporarily disabled by the administrator.',
      rawRedactedForLog: { status: 'API_DISABLED' },
    };
  }

  if (config.environment === 'mock') {
    // Synthetic identity records are for development only. Never let a production
    // deployment charge customers for mock NIN/BVN/CAC data if live provider setup
    // is missing or was accidentally switched to mock mode.
    if (process.env['NODE_ENV'] === 'production') {
      return {
        outcome: 'failed',
        environment: 'mock',
        isMockResult: true,
        httpStatus: 503,
        endpointPath: '/mock/disabled-in-production',
        durationMs: 0,
        providerReference: null,
        providerStatus: 'LIVE_PROVIDER_NOT_CONFIGURED',
        errorCode: 'PROVIDER_NOT_CONFIGURED',
        errorMessage: 'Live identity verification is not configured. No charge was made; please contact support.',
        rawRedactedForLog: { mode: 'mock', blocked: true, reason: 'production_requires_live_provider' },
      };
    }
    return runMockAdapter(input);
  }

  if (config.keyMissingInLiveMode || !config.apiKey) {
    return {
      outcome: 'failed',
      environment: config.environment,
      isMockResult: false,
      httpStatus: 503,
      endpointPath: '/missing-credentials',
      durationMs: 0,
      providerReference: null,
      providerStatus: 'PROVIDER_KEY_MISSING',
      errorCode: 'PROVIDER_AUTH_MISSING',
      errorMessage: 'Service is temporarily unavailable. Please try again shortly.',
      rawRedactedForLog: {
        providerName: config.providerName,
        environment: config.environment,
        status: 'PROVIDER_KEY_MISSING',
        hasBaseUrl: Boolean(config.baseUrl),
        keyNeedsResave: config.keyNeedsResave,
      },
    };
  }

  return runConfiguredProviderAdapter(config, input);
}

export async function checkProviderTransactionStatus(
  reference: string,
  providerReference: string | null,
): Promise<{ status: 'succeeded' | 'failed' | 'pending'; message: string; isMock: boolean }> {
  const config = await getActiveProviderConfig();
  if (config.environment === 'mock') {
    return {
      status: 'failed',
      isMock: true,
      message: `Mock reconciliation completed for ${providerReference || reference}. No live provider debit occurred; eligible for automatic refund.`,
    };
  }
  return {
    status: 'pending',
    isMock: false,
    message: 'Check the transaction reference inside your provider dashboard before issuing a manual refund or retry.',
  };
}

export async function fetchLiveProviderBalance(): Promise<{
  ok: boolean;
  environment: ProviderEnvironment;
  httpStatus: number | null;
  balance: number | null;
  currency: string;
  message: string;
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const config = await getActiveProviderConfig();

  if (config.environment === 'mock') {
    return {
      ok: false,
      environment: 'mock',
      httpStatus: null,
      balance: null,
      currency: 'NGN',
      message: 'Mock testing mode is active — live Hubbu balance is unavailable.',
      checkedAt,
    };
  }

  const check = validateProviderBaseUrl(config.baseUrl);
  if (!check.valid || !check.normalized || !config.apiKey) {
    return {
      ok: false,
      environment: config.environment,
      httpStatus: null,
      balance: null,
      currency: 'NGN',
      message: !config.apiKey
        ? 'No active Hubbu API key found. Save it in Admin Console → API Management or Settings → Secrets.'
        : check.reason || 'Hubbu API base URL is invalid.',
      checkedAt,
    };
  }

  const balanceMap = config.endpointMappings['hubbu.balance'] || { path: '/balance', method: 'GET' as const };
  const targetUrl = joinProviderUrl(check.normalized, balanceMap.path || '/balance');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const res = await fetch(targetUrl, {
      method: balanceMap.method === 'POST' ? 'POST' : 'GET',
      headers: buildProviderAuthHeaders(config),
      signal: controller.signal,
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      json = {};
    }

    if (!res.ok) {
      return {
        ok: false,
        environment: config.environment,
        httpStatus: res.status,
        balance: null,
        currency: 'NGN',
        message:
          res.status === 401 || res.status === 403
            ? `Hubbu rejected API credentials (HTTP ${res.status}).`
            : `Hubbu balance endpoint returned HTTP ${res.status}.`,
        checkedAt,
      };
    }

    const dataNode = (json['data'] && typeof json['data'] === 'object' ? json['data'] : json) as Record<string, unknown>;
    const walletNode = (dataNode['wallet'] && typeof dataNode['wallet'] === 'object' ? dataNode['wallet'] : {}) as Record<string, unknown>;
    const rawBal =
      dataNode['balance'] ??
      dataNode['wallet_balance'] ??
      dataNode['available_balance'] ??
      walletNode['balance'] ??
      json['balance'];
    const parsedBal = rawBal !== undefined && rawBal !== null && rawBal !== '' ? Number(String(rawBal).replace(/,/g, '')) : NaN;
    const balance = Number.isFinite(parsedBal) ? parsedBal : null;
    const currency = String(dataNode['currency'] || walletNode['currency'] || json['currency'] || 'NGN').toUpperCase();

    return {
      ok: true,
      environment: config.environment,
      httpStatus: res.status,
      balance,
      currency,
      message:
        balance !== null
          ? balance < 200
            ? `Connected to Hubbu (HTTP ${res.status}). Low balance: ${currency} ${balance.toLocaleString('en-NG', { minimumFractionDigits: 2 })} — top up your Hubbu wallet so live verifications do not fail with HTTP 402.`
            : `Connected to Hubbu (HTTP ${res.status}). Live balance: ${currency} ${balance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}.`
          : `Connected to Hubbu (HTTP ${res.status}).`,
      checkedAt,
    };
  } catch (err) {
    return {
      ok: false,
      environment: config.environment,
      httpStatus: null,
      balance: null,
      currency: 'NGN',
      message: err instanceof Error && err.name === 'AbortError'
        ? 'Hubbu balance check timed out.'
        : 'Could not reach Hubbu API server.',
      checkedAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function runProviderHealthCheck(): Promise<{
  status: 'mock_mode' | 'docs_required' | 'configured_ready' | 'error';
  message: string;
  environment: ProviderEnvironment;
  providerName: string;
  hasBaseUrl: boolean;
  hasApiKey: boolean;
  mappedOperationsCount: number;
  liveProbeStatus?: number | null;
  liveBalance?: number | null;
  liveCurrency?: string;
  checkedAt: string;
}> {
  const config = await getActiveProviderConfig();
  const checkedAt = new Date().toISOString();
  const mappedOperationsCount = Object.values(config.endpointMappings).filter((e) => e?.path?.trim().startsWith('/')).length;

  if (config.environment === 'mock') {
    return {
      status: 'mock_mode',
      message:
        'Mock testing mode is active. Wallet billing, idempotency, PDF slips, receipts, and NDPC masking are operational. Save your provider base URL, auth header, secret key, and endpoint paths to go live.',
      environment: 'mock',
      providerName: config.providerName,
      hasBaseUrl: Boolean(config.baseUrl),
      hasApiKey: Boolean(config.apiKey),
      mappedOperationsCount,
      checkedAt,
    };
  }

  const check = validateProviderBaseUrl(config.baseUrl);
  if (!check.valid || !check.normalized) {
    return {
      status: 'error',
      message: check.reason || 'Configured provider URL failed validation.',
      environment: config.environment,
      providerName: config.providerName,
      hasBaseUrl: Boolean(config.baseUrl),
      hasApiKey: Boolean(config.apiKey),
      mappedOperationsCount,
      checkedAt,
    };
  }

  if (mappedOperationsCount === 0) {
    return {
      status: 'docs_required',
      message:
        'HTTPS base URL and encrypted secret key are saved, but no operation endpoint paths are mapped yet. Add the exact endpoint paths from your provider developer docs.',
      environment: config.environment,
      providerName: config.providerName,
      hasBaseUrl: Boolean(config.baseUrl),
      hasApiKey: Boolean(config.apiKey),
      mappedOperationsCount,
      checkedAt,
    };
  }

  const balanceCheck = await fetchLiveProviderBalance();
  const liveProbeStatus = balanceCheck.httpStatus;
  const liveProbeNote = ` ${balanceCheck.message}`;

  const isLowBalance = balanceCheck.ok && balanceCheck.balance !== null && balanceCheck.balance < 200;
  const status =
    liveProbeStatus === 401 || liveProbeStatus === 403 || !balanceCheck.ok
      ? 'error'
      : 'configured_ready';

  return {
    status: isLowBalance ? 'configured_ready' : status,
    message: `${config.providerName} is configured in ${config.environment.toUpperCase()} mode with ${mappedOperationsCount} mapped endpoint(s) using ${config.authHeaderType}.${liveProbeNote}`,
    environment: config.environment,
    providerName: config.providerName,
    hasBaseUrl: Boolean(config.baseUrl),
    hasApiKey: Boolean(config.apiKey),
    mappedOperationsCount,
    liveProbeStatus,
    liveBalance: balanceCheck.balance,
    liveCurrency: balanceCheck.currency,
    checkedAt,
  };
}

export interface RouteProbeResult {
  httpStatus: number | null;
  state: 'reachable' | 'not_found' | 'error';
  note: string;
}

// Sends safe unauthenticated requests (no API key, no customer data, zero provider cost)
// to verify whether each mapped relative path exists on the configured HTTPS provider host.
export async function probeMappedProviderRoutes(
  overrideMappings?: Record<string, EndpointMappingEntry>,
): Promise<{
  ok: boolean;
  baseUrl: string;
  checkedAt: string;
  results: Record<string, RouteProbeResult>;
}> {
  const checkedAt = new Date().toISOString();
  const config = await getActiveProviderConfig();
  const baseCheck = validateProviderBaseUrl(config.baseUrl);
  if (!baseCheck.valid || !baseCheck.normalized) {
    return {
      ok: false,
      baseUrl: config.baseUrl,
      checkedAt,
      results: {},
    };
  }

  const mappingsToCheck: Record<string, EndpointMappingEntry> = {
    ...(config.providerName.trim().toLowerCase() === 'hubbu'
      ? {
          'hubbu.balance': { path: '/balance', method: 'GET' },
          'nin.verify': { path: '/nin/verify', method: 'POST' },
          'bvn.verify': { path: '/bvn/verify', method: 'POST' },
        }
      : {}),
    ...config.endpointMappings,
    ...(overrideMappings || {}),
  };

  const results: Record<string, RouteProbeResult> = {};
  const entries = Object.entries(mappingsToCheck).filter(
    ([, entry]) => Boolean(entry?.path && entry.path.trim().startsWith('/')),
  );

  await Promise.all(
    entries.map(async ([opKey, entry]) => {
      const cleanPath = entry.path.trim();
      const method = entry.method === 'GET' ? 'GET' : 'POST';
      const targetUrl = joinProviderUrl(baseCheck.normalized!, cleanPath);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(targetUrl, {
          method,
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: method === 'POST' ? '{}' : undefined,
          redirect: 'manual',
          signal: controller.signal,
        });
        if (res.status === 404) {
          results[opKey] = {
            httpStatus: 404,
            state: 'not_found',
            note: `HTTP 404 — ${cleanPath} does not exist on provider.`,
          };
        } else if (res.status === 401 || res.status === 403) {
          results[opKey] = {
            httpStatus: res.status,
            state: 'reachable',
            note: `HTTP ${res.status} — route exists (requires API key).`,
          };
        } else if (res.status === 405) {
          results[opKey] = {
            httpStatus: 405,
            state: 'error',
            note: `HTTP 405 — route exists but HTTP method (${method}) may be wrong.`,
          };
        } else {
          results[opKey] = {
            httpStatus: res.status,
            state: 'reachable',
            note: `HTTP ${res.status} — route responded.`,
          };
        }
      } catch (err) {
        results[opKey] = {
          httpStatus: null,
          state: 'error',
          note:
            err instanceof Error && err.name === 'AbortError'
              ? 'Timed out while checking route.'
              : 'Network error reaching provider route.',
        };
      } finally {
        clearTimeout(timeout);
      }
    }),
  );

  return {
    ok: true,
    baseUrl: baseCheck.normalized,
    checkedAt,
    results,
  };
}

