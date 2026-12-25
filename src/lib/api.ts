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

function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  if (!API_BASE_URL) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getAuthToken(): string | null {
  return memoryToken;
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
  const finishActivity = beginButtonActivity({
    isMutation,
    fallbackSuccessText: isMutation && !isLogout ? 'Action completed successfully.' : undefined,
  });

  try {
    const res = await fetch(resolveApiUrl(path), {
      ...options,
      headers,
      credentials: 'include',
    });

    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json') ? await res.json() : {};

    if (!res.ok) {
      finishActivity(false);
      throw new ApiError(
        (data as { error?: string }).error || `Request failed (${res.status})`,
        res.status,
        data as Record<string, unknown>,
      );
    }

    finishActivity(true);
    return data as T;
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

  try {
    const res = await fetch(resolveApiUrl(path), {
      method: 'GET',
      headers,
      credentials: 'include',
    });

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
