const SENSITIVE_KEYS = new Set([
  'nin',
  'bvn',
  'password',
  'passwordhash',
  'apikey',
  'api_key',
  'apisecretkey',
  'api_secret_key',
  'secret',
  'secretkey',
  'token',
  'accesstoken',
  'authorization',
  'webhooksecret',
  'x-api-key',
  'identifier',
]);

const BINARY_LOG_KEYS = new Set([
  'pdf_base64',
  'slip_base64',
  'pdfbase64',
  'slipbase64',
  'pdf',
  'photo',
  'photo_base64',
  'photobase64',
  'image',
  'signature',
]);

export function redactString(input: string): string {
  if (!input) return input;
  // Mask any standalone 11-digit NIN/BVN sequences while keeping last 4 digits
  let out = input.replace(/\b(\d{7})(\d{4})\b/g, '*******$2');
  // Redact Bearer tokens
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]');
  return out;
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return redactString(value);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactValue(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const lower = k.toLowerCase();
      if (SENSITIVE_KEYS.has(lower)) {
        if (typeof v === 'string' && v.length >= 4 && (lower === 'nin' || lower === 'bvn' || lower === 'identifier')) {
          out[k] = `${'*'.repeat(Math.max(4, v.length - 4))}${v.slice(-4)}`;
        } else {
          out[k] = '[REDACTED]';
        }
      } else if (BINARY_LOG_KEYS.has(lower) && typeof v === 'string' && v.length > 64) {
        out[k] = `[BINARY_REDACTED len=${v.length}]`;
      } else {
        out[k] = redactValue(v, depth + 1);
      }
    }
    return out;
  }
  return '[UNSERIALIZABLE]';
}

export function safeRedactJson(value: unknown): string {
  try {
    return JSON.stringify(redactValue(value));
  } catch {
    return '{}';
  }
}
