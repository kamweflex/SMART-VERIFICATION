import { beginButtonActivity, showToast } from './buttonActivity.ts';

// Session Bearer token lives strictly in JS memory (never in localStorage/sessionStorage).
// Reload persistence is handled via partitioned HttpOnly cookie sent by the server.
let memoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  memoryToken = token;
}

// Optional build-time API origin for split hosting (e.g. Cloudflare Pages at smartvarfy.com.ng
// talking to https://api.smartvarfy.com.ng). Empty string preserves same-origin requests.
const API_BASE_URL = String(import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

const RETRY_DELAYS_MS = [1000, 2000, 4000] as const;
export const HIGH_TRAFFIC_MESSAGE = 'High traffic, please try again in a few seconds';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableStatus(status: number): boolean {
  return status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  // Production Cloudflare serves the website and proxies /api/* through its Worker.
  // Keep API calls same-origin there, even if a stale VITE_API_BASE_URL was set during
  // a previous build; otherwise slip downloads can bypass the Cloudflare API proxy.
  if (
    typeof window !== 'undefined' &&
    (/^(?:www\.)?smartvarfy\.com\.ng$/i.test(window.location.hostname) ||
      /\.(?:workers|pages)\.dev$/i.test(window.location.hostname)) &&
    (normalizedPath === '/api' || normalizedPath.startsWith('/api/'))
  ) {
    return normalizedPath;
  }

  if (!API_BASE_URL) return path;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export interface ApiRetryOptions {
  retries?: number;
  onRetry?: (attempt: number, maxRetries: number, message: string) => void;
}

export class ApiError extends Error {
  status: number;
  data: Record<string, unknown>;
  constructor(message: string, status: number, data: Record<string, unknown> = {}) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestInit = {},
  retryOptions: ApiRetryOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('X-Requested-With', 'SmartVarfy');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }
  if (typeof options.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const method = (options.method || 'GET').toUpperCase();
  const isMutation = method !== 'GET' && method !== 'HEAD';
  const isLogout = path.includes('/auth/logout');
  const isVerificationPost =
    method === 'POST' &&
    (path.split('?')[0] === '/api/customer/verifications' ||
      path.split('?')[0] === '/customer/verifications');
  let hasVerificationIdempotencyKey = false;
  if (isVerificationPost && typeof options.body === 'string') {
    try {
      const body = JSON.parse(options.body);
      hasVerificationIdempotencyKey =
        typeof body.idempotencyKey === 'string' && body.idempotencyKey.trim().length >= 8;
    } catch {
      hasVerificationIdempotencyKey = false;
    }
  }
  // Caller-supplied retry counts must never override mutation safety.
  // Only safe reads and verification POSTs with an idempotency key may retry.
  const retryEligible = !isMutation || (isVerificationPost && hasVerificationIdempotencyKey);
  const requestedRetries =
    retryOptions.retries !== undefined
      ? Math.max(0, Math.min(retryOptions.retries, RETRY_DELAYS_MS.length))
      : RETRY_DELAYS_MS.length;
  const maxRetries = retryEligible ? requestedRetries : 0;

  const finishActivity = beginButtonActivity({
    isMutation,
    fallbackSuccessText: isMutation && !isLogout ? 'Action completed successfully.' : undefined,
  });

  const targetUrl = resolveApiUrl(path);
  const isVtuPurchase = method === 'POST' && /\/api\/customer\/vtu\/purchase(?:[?#]|$)/i.test(path);

  try {
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const res = await fetch(targetUrl, {
          ...options,
          headers,
          credentials: 'include',
        });

        const contentType = res.headers.get('content-type') || '';
        const data = contentType.includes('application/json') ? await res.json() : {};
        const retriesExhaustedUpstream = res.headers.get('x-sv-retries-exhausted') === '1';
        const serverError =
          typeof (data as { error?: unknown }).error === 'string'
            ? (data as { error: string }).error.trim()
            : '';
        const isConfigError =
          res.headers.get('x-sv-config-error') === '1' ||
          (data as { code?: string }).code === 'DATABASE_INITIALIZING' ||
          /not configured in Cloudflare|BACKEND_ORIGIN|API origin is incorrectly configured/i.test(serverError);

        if (!res.ok) {
          if (!isConfigError && !retriesExhaustedUpstream && isRetryableStatus(res.status) && attempt < maxRetries) {
            retryOptions.onRetry?.(attempt + 1, maxRetries, 'Please wait, verifying...');
            await sleep(RETRY_DELAYS_MS[attempt]);
            continue;
          }

          finishActivity(false);
          // Preserve a meaningful backend error. Never tell VTU buyers "High traffic, try again"
          // on an ambiguous proxy/server error because the order may already have reached the provider.
          const message =
            isConfigError && serverError
              ? serverError
              : serverError ||
                (isVtuPurchase && isRetryableStatus(res.status) && res.status !== 429
                  ? 'Order confirmation was delayed. Please check Virtual Purchases history before retrying so you do not place a duplicate order.'
                  : isRetryableStatus(res.status)
                    ? HIGH_TRAFFIC_MESSAGE
                    : `Request failed (${res.status})`);
          throw new ApiError(message, res.status, data as Record<string, unknown>);
        }

        finishActivity(true);
        return data as T;
      } catch (err) {
        if (err instanceof ApiError) {
          throw err;
        }
        // A fetch/network failure has no HTTP response, so it cannot reliably be called
        // "high traffic". Log safe request diagnostics without request bodies, PINs, or tokens.
        if (attempt < maxRetries) {
          retryOptions.onRetry?.(attempt + 1, maxRetries, 'Please wait, verifying...');
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        finishActivity(false);
        const errorName = err instanceof Error ? err.name : 'UnknownError';
        console.error('[SmartVarfy API] Network request failed before receiving an HTTP response', {
          endpoint: path.split('?')[0],
          method,
          status: null,
          errorName,
          isVtuPurchase,
        });
        if (isVtuPurchase) {
          throw new ApiError(
            'Could not connect to the VTU purchase service. Check Virtual Purchases history before trying again; do not resubmit while the order status is unknown.',
            503,
            { code: 'VTU_NETWORK_OUTCOME_UNKNOWN' },
          );
        }
        throw new ApiError(HIGH_TRAFFIC_MESSAGE, 503);
      }
    }

    finishActivity(false);
    throw new ApiError(HIGH_TRAFFIC_MESSAGE, 503);
  } catch (err) {
    finishActivity(false);
    throw err;
  }
}

export async function downloadAuthenticatedFile(
  path: string,
  fallbackFilename: string,
): Promise<{ ok: boolean; filename: string; source?: string }> {
  const headers = new Headers();
  headers.set('X-Requested-With', 'SmartVarfy');
  if (memoryToken) {
    headers.set('Authorization', `Bearer ${memoryToken}`);
  }

  const finishActivity = beginButtonActivity({ isMutation: false });
  const targetUrl = resolveApiUrl(path);

  try {
    let res: Response | null = null;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      try {
        const candidate = await fetch(targetUrl, {
          method: 'GET',
          headers,
          credentials: 'include',
        });
        const exhausted = candidate.headers.get('x-sv-retries-exhausted') === '1';
        if (!candidate.ok && !exhausted && isRetryableStatus(candidate.status) && attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        res = candidate;
        break;
      } catch (fetchErr) {
        if (attempt < RETRY_DELAYS_MS.length) {
          await sleep(RETRY_DELAYS_MS[attempt]);
          continue;
        }
        throw new ApiError(HIGH_TRAFFIC_MESSAGE, 503, { cause: fetchErr instanceof Error ? fetchErr.message : 'network' });
      }
    }

    if (!res) {
      throw new ApiError(HIGH_TRAFFIC_MESSAGE, 503);
    }

    if (!res.ok) {
      let errorMsg = `Download failed (${res.status})`;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('application/json')) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (json.error) errorMsg = json.error;
      }
      throw new ApiError(errorMsg, res.status);
    }

    const disposition = res.headers.get('content-disposition') || '';
    const filenameMatch = disposition.match(/filename="?([^";\n]+)"?/i);
    const filename = filenameMatch?.[1]?.trim() || fallbackFilename;
    const source = res.headers.get('x-slip-source') || undefined;

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (fallbackFilename.toLowerCase().endsWith('.pdf') && !ct.includes('application/pdf') && !ct.includes('application/octet-stream')) {
      throw new ApiError('The server did not return a valid PDF document. Please try again.', 502);
    }

    const blob = await res.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Delay revoke slightly so mobile WebViews/Safari finish reading the blob
    setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);

    finishActivity(true);
    showToast({ kind: 'success', text: `Downloaded ${filename}.` });
    return { ok: true, filename, source };
  } catch (err) {
    finishActivity(false);
    throw err;
  }
}

export function formatNaira(kobo: number): string {
  const naira = (Number(kobo) || 0) / 100;
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(naira);
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-NG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function generateIdempotencyKey(prefix = 'ver'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
