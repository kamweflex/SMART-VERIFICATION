import crypto from 'crypto';
import { desc } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { apiConfigurations } from '../db/schema.ts';
import { decryptSecret, isPersistentEncryptionKeyConfigured, safeTimingEqual } from './crypto.ts';

export type PaymentGatewayProvider = 'paystack' | 'sandbox';

export interface ResolvedPaystackConfig {
  provider: 'paystack';
  secretKey: string | null;
  webhookSecret: string | null;
  secretKeyLast4: string | null;
  hasSecretKey: boolean;
  keyNeedsResave: boolean;
  encryptionKeyConfigured: boolean;
  source: 'database' | 'environment' | 'none';
  mode: 'live_configured' | 'sandbox_test';
}

export async function getPaystackConfig(): Promise<ResolvedPaystackConfig> {
  const envSecret =
    process.env['PAYSTACK_SECRET_KEY']?.trim() ||
    process.env['PAYMENT_SECRET_KEY']?.trim() ||
    '';
  const rawEnvWebhookSecret =
    process.env['PAYSTACK_WEBHOOK_SECRET']?.trim() ||
    process.env['PAYMENT_WEBHOOK_SECRET']?.trim() ||
    '';
  const envWebhookSecret = /^https?:\/\//i.test(rawEnvWebhookSecret) ? '' : rawEnvWebhookSecret;
  const encryptionKeyConfigured = isPersistentEncryptionKeyConfigured();

  let dbSecret: string | null = null;
  let dbLast4: string | null = null;
  let dbHasEncryptedRow = false;
  try {
    const [row] = await db
      .select({
        paystackSecretKeyEncrypted: apiConfigurations.paystackSecretKeyEncrypted,
        paystackSecretKeyLast4: apiConfigurations.paystackSecretKeyLast4,
      })
      .from(apiConfigurations)
      .orderBy(desc(apiConfigurations.id))
      .limit(1);

    if (row?.paystackSecretKeyEncrypted) {
      dbHasEncryptedRow = true;
      dbSecret = decryptSecret(row.paystackSecretKeyEncrypted);
      dbLast4 = row.paystackSecretKeyLast4 || null;
    }
  } catch {
    // Fallback cleanly to environment variables if table lookup fails
  }

  const secretKey = dbSecret || envSecret || null;
  // Paystack signs x-paystack-signature using the account's Secret Key (or optional override)
  const webhookSecret = envWebhookSecret || secretKey;
  const source: 'database' | 'environment' | 'none' = dbSecret
    ? 'database'
    : envSecret
      ? 'environment'
      : 'none';
  const keyNeedsResave = dbHasEncryptedRow && !dbSecret && !envSecret;

  return {
    provider: 'paystack',
    secretKey,
    webhookSecret,
    secretKeyLast4: dbLast4 || (envSecret ? envSecret.slice(-4) : null),
    hasSecretKey: Boolean(secretKey),
    keyNeedsResave,
    encryptionKeyConfigured,
    source,
    // Only a Paystack live secret key enables real wallet funding. Test keys must never
    // make a production deployment appear live-ready.
    mode: secretKey && /^sk_live_/i.test(secretKey) ? 'live_configured' : 'sandbox_test',
  };
}

export function verifyPaystackSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!signatureHeader || !secret) return false;
  const computed = crypto.createHmac('sha512', secret).update(rawBody).digest('hex');
  return safeTimingEqual(computed.toLowerCase(), signatureHeader.trim().toLowerCase());
}

export async function initializePaystackTransaction(params: {
  secretKey: string;
  email: string;
  amountKobo: number;
  reference?: string;
  callbackUrl: string;
}): Promise<{ ok: true; authorizationUrl: string; accessCode: string; reference: string } | { ok: false; error: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.secretKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        email: params.email,
        amount: params.amountKobo,
        currency: 'NGN',
        ...(params.reference ? { reference: params.reference } : {}),
        callback_url: params.callbackUrl,
      }),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; access_code?: string; reference?: string };
    };

    if (!res.ok || !data.status || !data.data?.authorization_url || !data.data?.reference?.trim()) {
      return {
        ok: false,
        error: data.message || `Paystack rejected transaction initialization (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      authorizationUrl: data.data.authorization_url,
      accessCode: data.data.access_code || '',
      reference: data.data.reference.trim(),
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Paystack initialization timed out. Please try again.'
          : 'Unable to reach Paystack right now. Please try again.',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function verifyPaystackTransaction(params: {
  secretKey: string;
  reference: string;
}): Promise<
  | {
      ok: true;
      status: string;
      amountKobo: number;
      currency: string;
      gatewayReference: string;
      eventId: string;
    }
  | { ok: false; error: string }
> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(params.reference)}`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${params.secretKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      },
    );

    const payload = (await res.json().catch(() => ({}))) as {
      status?: boolean;
      message?: string;
      data?: {
        id?: number | string;
        status?: string;
        amount?: number;
        currency?: string;
        reference?: string;
      };
    };

    if (!res.ok || !payload.status || !payload.data) {
      return {
        ok: false,
        error: payload.message || `Unable to verify transaction with Paystack (HTTP ${res.status}).`,
      };
    }

    if (String(payload.data.reference || '') !== params.reference) {
      return { ok: false, error: 'Paystack verification reference does not match the initialized transaction.' };
    }

    return {
      ok: true,
      status: String(payload.data.status || '').toLowerCase(),
      amountKobo: Number(payload.data.amount || 0),
      currency: String(payload.data.currency || 'NGN').toUpperCase(),
      gatewayReference: String(payload.data.id || payload.data.reference || params.reference),
      eventId: `paystack-verify:${payload.data.id || params.reference}`,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error && err.name === 'AbortError'
          ? 'Paystack verification timed out. Please try again.'
          : 'Unable to reach Paystack to verify payment.',
    };
  } finally {
    clearTimeout(timer);
  }
}


export interface PaystackBank {
  name: string;
  code: string;
}

export async function getPaystackBanks(secretKey: string): Promise<
  | { ok: true; banks: PaystackBank[] }
  | { ok: false; error: string }
> {
  const result = await paystackDvaRequest<Array<{ name?: string; code?: string; active?: boolean; country?: string }>>(
    secretKey,
    '/bank?country=nigeria&currency=NGN&perPage=100',
    'GET',
  );
  if (!result.ok) return result;
  return {
    ok: true,
    banks: result.data
      .filter((bank) => Boolean(bank.name && bank.code) && bank.active !== false)
      .map((bank) => ({ name: bank.name!, code: String(bank.code!) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

export interface PaystackDvaProvider {
  name: string;
  slug: string;
  id?: number;
}

async function paystackDvaRequest<T>(secretKey: string, path: string, method: 'GET' | 'POST', body?: Record<string, unknown>): Promise<{ ok: true; data: T; message: string } | { ok: false; error: string; definitive: boolean }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`https://api.paystack.co${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const payload = (await response.json().catch(() => ({}))) as {
      status?: boolean;
      message?: string;
      data?: T;
    };
    if (!response.ok || payload.status !== true || (method === 'GET' && payload.data === undefined)) {
      return { ok: false, error: payload.message || `Paystack DVA request failed (HTTP ${response.status}).`, definitive: true };
    }
    return { ok: true, data: payload.data as T, message: payload.message || 'Request accepted.' };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error && error.name === 'AbortError'
        ? 'Paystack DVA request timed out. Check the account status before trying again.'
        : 'Unable to reach Paystack DVA service. Check the account status before retrying.',
      definitive: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getPaystackDvaProviders(secretKey: string): Promise<
  | { ok: true; providers: PaystackDvaProvider[] }
  | { ok: false; error: string }
> {
  const result = await paystackDvaRequest<Array<{ bank_name?: string; provider_slug?: string; bank_id?: number; id?: number }>>(
    secretKey,
    '/dedicated_account/available_providers',
    'GET',
  );
  if (!result.ok) return result;
  return {
    ok: true,
    providers: result.data
      .filter((provider) => Boolean(provider.bank_name && provider.provider_slug))
      .map((provider) => ({
        name: provider.bank_name!,
        slug: provider.provider_slug!,
        ...(provider.bank_id ? { id: provider.bank_id } : provider.id ? { id: provider.id } : {}),
      })),
  };
}

export async function assignPaystackDedicatedAccount(params: {
  secretKey: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  preferredBank: string;
  bvn: string;
  accountNumber?: string;
  bankCode?: string;
}): Promise<{ ok: true; message: string } | { ok: false; error: string; definitive: boolean }> {
  const payload: Record<string, unknown> = {
    email: params.email,
    first_name: params.firstName,
    last_name: params.lastName,
    phone: params.phone,
    preferred_bank: params.preferredBank,
    country: 'NG',
    bvn: params.bvn,
  };
  if (params.accountNumber && params.bankCode) {
    payload.account_number = params.accountNumber;
    payload.bank_code = params.bankCode;
  }
  const result = await paystackDvaRequest<unknown>(
    params.secretKey,
    '/dedicated_account/assign',
    'POST',
    payload,
  );
  return result.ok ? { ok: true, message: result.message } : result;
}
