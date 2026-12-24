import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../auth.ts';

const router = Router();

const providerResponseSchema = z.object({
  status: z.boolean(),
  message: z.string().optional(),
  data: z.object({
    business_name: z.string().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
    wallet_balance: z.number().finite().optional(),
    account_status: z.string().optional(),
    kyc_status: z.string().optional(),
    date_registered: z.string().optional(),
    virtual_accounts: z.array(z.object({
      provider: z.string().optional(),
      bank_name: z.string().optional(),
      acct_num: z.string().optional(),
      acct_name: z.string().optional(),
    })).optional(),
  }).optional(),
}).passthrough();

router.get('/account-details', requireAdmin('api_config:manage'), async (_req, res) => {
  const apiKey = process.env['VTUGATE_API_KEY']?.trim();
  const baseUrl = (process.env['VTUGATE_API_BASE_URL'] || 'https://api.vtugate.com').trim();

  if (!apiKey) {
    res.status(503).json({
      ok: false,
      configured: false,
      message: 'VTUGate API key is not configured in server-side Secrets.',
    });
    return;
  }

  let endpoint: URL;
  try {
    endpoint = new URL('/api/v1/accountdetails', baseUrl);
    if (endpoint.protocol !== 'https:') throw new Error('HTTPS required');
  } catch {
    res.status(500).json({ ok: false, message: 'VTUGate API base URL must be a valid HTTPS URL.' });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      body: new URLSearchParams(),
      signal: controller.signal,
    });

    const raw = await response.json().catch(() => null);
    const parsed = providerResponseSchema.safeParse(raw);

    if (!response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data) {
      res.status(502).json({
        ok: false,
        message: 'VTUGate did not return a valid successful account-details response.',
        providerHttpStatus: response.status,
      });
      return;
    }

    res.json({
      ok: true,
      message: parsed.data.message || 'VTUGate account details retrieved.',
      account: parsed.data.data,
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    console.error('VTUGate account-details request failed:', timedOut ? 'timeout' : 'network error');
    res.status(timedOut ? 504 : 502).json({
      ok: false,
      message: timedOut
        ? 'VTUGate account-details request timed out.'
        : 'Unable to reach VTUGate account-details service.',
    });
  } finally {
    clearTimeout(timeout);
  }
});


const serviceTypeSchema = z.enum(['airtime', 'data', 'tv', 'electricity', 'education', 'sms']);
const fetchServicesResponseSchema = z.object({
  status: z.boolean(),
  service_type: serviceTypeSchema.optional(),
  mode: z.enum(['api_key', 'managed']).optional(),
  data: z.array(z.object({
    service_id: z.number().int(),
    provider: z.string().optional(),
    network_name: z.string().optional(),
    service_fee: z.number().optional(),
    service_fee_type: z.string().optional(),
    commission_type: z.string().optional(),
    commission_value: z.number().optional(),
  }).passthrough()).optional(),
}).passthrough();

const transactionHistoryResponseSchema = z.object({
  status: z.boolean(),
  data: z.array(z.record(z.string(), z.unknown())).optional(),
  pagination: z.object({
    current_page: z.number().optional(),
    last_page: z.number().optional(),
    per_page: z.number().optional(),
    total: z.number().optional(),
  }).passthrough().optional(),
  message: z.string().optional(),
}).passthrough();

const transactionStatusResponseSchema = z.object({
  status: z.boolean(),
  message: z.string().optional(),
  data: z.record(z.string(), z.unknown()).optional(),
}).passthrough();

async function callVtugate(path: string, fields: Record<string, string>, res: import('express').Response) {
  const apiKey = process.env['VTUGATE_API_KEY']?.trim();
  const baseUrl = (process.env['VTUGATE_API_BASE_URL'] || 'https://api.vtugate.com').trim();
  if (!apiKey) {
    res.status(503).json({ ok: false, configured: false, message: 'VTUGate API key is not configured in server-side Secrets.' });
    return null;
  }
  let endpoint: URL;
  try {
    endpoint = new URL(path, baseUrl);
    if (endpoint.protocol !== 'https:') throw new Error('HTTPS required');
  } catch {
    res.status(500).json({ ok: false, message: 'VTUGate API base URL must be a valid HTTPS URL.' });
    return null;
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Authorization: `Bearer ${apiKey}`,
        Accept: 'application/json',
      },
      body: new URLSearchParams(fields),
      signal: controller.signal,
    });
    const raw: unknown = await response.json().catch(() => null);
    return { response, raw };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'AbortError';
    console.error('VTUGate request failed:', path, timedOut ? 'timeout' : 'network error');
    res.status(timedOut ? 504 : 502).json({
      ok: false,
      message: timedOut ? 'VTUGate request timed out.' : 'Unable to reach VTUGate.',
    });
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

router.get('/services', requireAdmin('api_config:manage'), async (req, res) => {
  const parsedType = serviceTypeSchema.safeParse(req.query['service_type']);
  if (!parsedType.success) {
    res.status(400).json({ ok: false, message: 'service_type must be airtime, data, tv, electricity, education or sms.' });
    return;
  }
  const result = await callVtugate('/api/v1/fetchservices', { service_type: parsedType.data }, res);
  if (!result) return;
  const parsed = fetchServicesResponseSchema.safeParse(result.raw);
  if (!result.response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data || !parsed.data.mode) {
    res.status(502).json({ ok: false, message: 'VTUGate returned an invalid or unsuccessful service catalogue response.', providerHttpStatus: result.response.status });
    return;
  }
  res.json({ ok: true, service_type: parsed.data.service_type || parsedType.data, mode: parsed.data.mode, services: parsed.data.data });
});

router.get('/transaction-history', requireAdmin('api_config:manage'), async (req, res) => {
  const allowed = {
    status: ['all', 'success', 'failed', 'pending'],
    service_type: ['all', 'airtime', 'data', 'tv', 'electricity', 'education', 'broadband', 'sms'],
    date_range: ['all', 'today', 'yesterday', 'week', 'month', 'year'],
    channel: ['all', 'api', 'sdk', 'web', 'scheduled', 'unknown'],
    sort_by: ['created_at', 'amount', 'status', 'service_type'],
    order: ['asc', 'desc'],
  } as const;
  const fields: Record<string, string> = {};
  const page = Number(req.query['page'] ?? 1);
  const perPage = Number(req.query['per_page'] ?? 15);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(perPage) || perPage < 1 || perPage > 50) {
    res.status(400).json({ ok: false, message: 'page must be positive and per_page must be between 1 and 50.' });
    return;
  }
  fields['page'] = String(page);
  fields['per_page'] = String(perPage);
  for (const key of Object.keys(allowed) as Array<keyof typeof allowed>) {
    const value = req.query[key];
    if (typeof value === 'string') {
      if (!(allowed[key] as readonly string[]).includes(value)) {
        res.status(400).json({ ok: false, message: `Invalid ${key} filter.` });
        return;
      }
      fields[key] = value;
    }
  }
  if (typeof req.query['search'] === 'string' && req.query['search'].length <= 120) fields['search'] = req.query['search'];
  const result = await callVtugate('/api/v1/transactionhistory', fields, res);
  if (!result) return;
  const parsed = transactionHistoryResponseSchema.safeParse(result.raw);
  if (!result.response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data) {
    res.status(502).json({ ok: false, message: 'VTUGate returned an invalid or unsuccessful transaction-history response.', providerHttpStatus: result.response.status });
    return;
  }
  res.json({ ok: true, transactions: parsed.data.data, pagination: parsed.data.pagination || null });
});

router.post('/transaction-status', requireAdmin('api_config:manage'), async (req, res) => {
  const body = z.object({
    transaction_id: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).optional(),
    external_reference: z.string().trim().min(1).max(120).optional(),
    client_reference: z.string().trim().min(1).max(120).optional(),
    requery: z.boolean().optional(),
  }).refine((value) => Boolean(value.transaction_id || value.external_reference || value.client_reference), {
    message: 'Provide transaction_id, external_reference or client_reference.',
  }).safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ ok: false, message: body.error.issues[0]?.message || 'Invalid transaction lookup.' });
    return;
  }
  const fields: Record<string, string> = {};
  if (body.data.transaction_id !== undefined) fields['transaction_id'] = String(body.data.transaction_id);
  if (body.data.external_reference) fields['external_reference'] = body.data.external_reference;
  if (body.data.client_reference) fields['client_reference'] = body.data.client_reference;
  fields['requery'] = String(body.data.requery ?? false);
  const result = await callVtugate('/api/v1/transactionstatus', fields, res);
  if (!result) return;
  const parsed = transactionStatusResponseSchema.safeParse(result.raw);
  if (!result.response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data) {
    res.status(502).json({ ok: false, message: 'VTUGate returned an invalid or unsuccessful transaction-status response.', providerHttpStatus: result.response.status });
    return;
  }
  res.json({ ok: true, message: parsed.data.message || 'Transaction status retrieved.', transaction: parsed.data.data });
});



const positiveServiceId = (value: unknown) => {
  const parsed = z.coerce.number().int().positive().safeParse(value);
  return parsed.success ? parsed.data : null;
};

const dataPlansResponseSchema = z.object({
  status: z.boolean(),
  message: z.string().optional(),
  data: z.object({
    provider_status: z.boolean().optional(),
    data_plans: z.array(z.object({
      code: z.string(),
      name: z.string(),
      price: z.number().finite(),
      face_value: z.number().finite().nullable().optional(),
      network_name: z.string().optional(),
      service_id: z.number().int().positive(),
      size_mb: z.number().finite().optional(),
      validity_days: z.number().finite().optional(),
      delivery_rate: z.number().finite().nullable().optional(),
      delivery_comment: z.string().nullable().optional(),
    }).passthrough()),
    provider_message: z.string().optional(),
    provider_name: z.string().optional(),
  }).optional(),
}).passthrough();

router.get('/data-plans', requireAdmin('api_config:manage'), async (req, res) => {
  const serviceId = positiveServiceId(req.query['service_id']);
  if (!serviceId) {
    res.status(400).json({ ok: false, message: 'A valid positive service_id is required.' });
    return;
  }
  const result = await callVtugate('/api/v1/fetchdataplans', { service_id: String(serviceId) }, res);
  if (!result) return;
  const parsed = dataPlansResponseSchema.safeParse(result.raw);
  if (!result.response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data?.data_plans) {
    res.status(502).json({ ok: false, message: 'VTUGate returned an invalid or unsuccessful data-plan response.', providerHttpStatus: result.response.status });
    return;
  }
  res.json({ ok: true, plans: parsed.data.data.data_plans, provider_name: parsed.data.data.provider_name || null });
});

const cablePlansResponseSchema = z.object({
  status: z.boolean(),
  message: z.string().optional(),
  data: z.object({
    cable_plans: z.array(z.object({
      code: z.string(),
      name: z.string(),
      price: z.number().finite(),
      face_value: z.number().finite().nullable().optional(),
      service_id: z.number().int().positive(),
    }).passthrough()),
  }).optional(),
}).passthrough();

router.get('/cable-plans', requireAdmin('api_config:manage'), async (req, res) => {
  const serviceId = positiveServiceId(req.query['service_id']);
  if (!serviceId) {
    res.status(400).json({ ok: false, message: 'A valid positive service_id is required.' });
    return;
  }
  const result = await callVtugate('/api/v1/fetchcableplans', { service_id: String(serviceId) }, res);
  if (!result) return;
  const parsed = cablePlansResponseSchema.safeParse(result.raw);
  if (!result.response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data?.cable_plans) {
    res.status(502).json({ ok: false, message: 'VTUGate returned an invalid or unsuccessful cable-plan response.', providerHttpStatus: result.response.status });
    return;
  }
  res.json({ ok: true, plans: parsed.data.data.cable_plans });
});

const educationPriceResponseSchema = z.object({
  status: z.boolean(),
  message: z.string().optional(),
  data: z.object({
    provider_status: z.boolean().optional(),
    description: z.string().optional(),
    type: z.string().optional(),
    price: z.number().finite(),
    face_value: z.number().finite().nullable().optional(),
    provider_message: z.string().optional(),
  }).optional(),
}).passthrough();

router.get('/education-price', requireAdmin('api_config:manage'), async (req, res) => {
  const serviceId = positiveServiceId(req.query['service_id']);
  if (!serviceId) {
    res.status(400).json({ ok: false, message: 'A valid positive service_id is required.' });
    return;
  }
  const result = await callVtugate('/api/v1/geteducationtypeprice', { service_id: String(serviceId) }, res);
  if (!result) return;
  const parsed = educationPriceResponseSchema.safeParse(result.raw);
  if (!result.response.ok || !parsed.success || parsed.data.status !== true || !parsed.data.data) {
    res.status(502).json({ ok: false, message: 'VTUGate returned an invalid or unsuccessful education-price response.', providerHttpStatus: result.response.status });
    return;
  }
  res.json({ ok: true, price: parsed.data.data });
});

export default router;
