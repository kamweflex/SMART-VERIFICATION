import { Router } from 'express';
import { requireAdmin, type AuthRequest } from '../auth.ts';
import { writeAuditLog } from '../audit.ts';
import {
  HISTORY_ENDPOINTS,
  callMegadata4u,
  extractAccountSummary,
  fetchMegadata4uCatalog,
  isSafeRelativeEndpointPath,
  readMegadata4uConfig,
} from '../megadata4uClient.ts';
import {
  loadVirtualPricing,
  saveVirtualPricing,
  virtualPricingUpdateSchema,
} from '../virtualPricing.ts';
import {
  checkAndAlertLowProviderBalance,
  loadLowBalanceAlertConfig,
  lowBalanceAlertUpdateSchema,
  saveLowBalanceAlertConfig,
  sendTestLowBalanceAlert,
} from '../lowBalanceAlert.ts';
import { getMailConfigStatus } from '../mailer.ts';

const router = Router();

export const MEGADATA4U_MODULES = [
  { key: 'balance', name: 'Account & Balance Check', detail: 'Live provider wallet balance, account type, and status', state: 'Connected (live)' },
  { key: 'data', name: 'Data Bundles', detail: 'MTN, Airtel, Glo and 9mobile live plans & customer checkout', state: 'Connected (live)' },
  { key: 'airtime', name: 'Airtime Top-up', detail: 'Instant VTU recharge across all 4 networks', state: 'Connected (live)' },
  { key: 'cable', name: 'Cable TV', detail: 'DStv, GOtv and Startimes validation & subscription', state: 'Connected (live)' },
  { key: 'electricity', name: 'Electricity', detail: 'DisCo meter validation & bill payment', state: 'Connected (live)' },
  { key: 'education', name: 'Result Checker PINs', detail: 'WAEC, NECO and NABTEB PIN orders; awaiting confirmed provider endpoint documentation', state: 'Coming soon' },
  { key: 'history', name: 'Transaction History', detail: 'Data, airtime, electricity and cable transaction logs', state: 'Connected (live)' },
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
    connectionStatus: cfg.configured && Boolean(cfg.validBaseUrl) ? 'configured_not_verified' : 'not_configured',
    modules: MEGADATA4U_MODULES.map((module) => {
      if (module.state === 'Coming soon') return module;
      const configured = cfg.configured && Boolean(cfg.validBaseUrl);
      return {
        ...module,
        state: configured ? 'Configured — connection not verified' : 'Not configured',
      };
    }),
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
      message: result.error || 'Unable to verify Virtual Purchases connection.',
    });
    return;
  }

  res.json({
    ok: true,
    configured: true,
    providerHttpStatus: result.status,
    message: 'Virtual Purchases account connected and verified live.',
    account: extractAccountSummary(result.data),
  });
});

router.get('/catalog', requireAdmin('api_config:manage'), async (req, res) => {
  const forceRefresh = req.query['refresh'] === '1';
  const [result, pricing] = await Promise.all([
    fetchMegadata4uCatalog(forceRefresh),
    loadVirtualPricing(),
  ]);
  if (!result.ok || !result.catalog) {
    res.status(502).json({ ok: false, message: result.error || 'Unable to fetch live Virtual Purchases catalogue.' });
    return;
  }
  if (result.catalog.account && Number.isFinite(result.catalog.account.accountBalance)) {
    void checkAndAlertLowProviderBalance({ balanceNaira: result.catalog.account.accountBalance });
  }
  res.json({ ok: true, ...result.catalog, pricing });
});

router.get('/low-balance-alert', requireAdmin('api_config:manage'), async (_req, res) => {
  const config = await loadLowBalanceAlertConfig();
  res.json({ ok: true, config, mail: getMailConfigStatus() });
});

router.put('/low-balance-alert', requireAdmin('api_config:manage'), async (req: AuthRequest, res) => {
  const parsed = lowBalanceAlertUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid low balance alert settings.',
    });
    return;
  }

  if (parsed.data.enabled && !parsed.data.alertEmail) {
    res.status(400).json({
      ok: false,
      error: 'Enter an email address to receive low-balance warnings.',
    });
    return;
  }

  try {
    const existing = await loadLowBalanceAlertConfig();
    const saved = await saveLowBalanceAlertConfig(
      {
        enabled: parsed.data.enabled,
        thresholdNaira: parsed.data.thresholdNaira,
        alertEmail: parsed.data.alertEmail,
        cooldownMinutes: parsed.data.cooldownMinutes,
        lastAlertSentAt: existing.lastAlertSentAt,
        lastAlertBalanceNaira: existing.lastAlertBalanceNaira,
      },
      req.authUser!.admin?.adminId ?? null,
    );

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'provider_low_balance_alert_updated',
      resourceType: 'low_balance_alert',
      resourceId: 'virtual_purchases',
      details: {
        enabled: saved.enabled,
        thresholdNaira: saved.thresholdNaira,
        alertEmailConfigured: Boolean(saved.alertEmail),
        cooldownMinutes: saved.cooldownMinutes,
      },
      req,
    });

    res.json({
      ok: true,
      config: saved,
      mail: getMailConfigStatus(),
      message: 'Low balance warning settings saved.',
    });
  } catch (err) {
    console.error('Save low balance alert error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ ok: false, error: 'Unable to save low balance warning settings.' });
  }
});

router.post('/low-balance-alert/test', requireAdmin('api_config:manage'), async (req: AuthRequest, res) => {
  try {
    const config = await loadLowBalanceAlertConfig();
    const overrideEmail = typeof req.body?.alertEmail === 'string' ? req.body.alertEmail.trim() : '';
    const recipient = overrideEmail || config.alertEmail;
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      res.status(400).json({ ok: false, error: 'Enter and save a valid alert email address first.' });
      return;
    }

    const cat = await fetchMegadata4uCatalog(false).catch(() => null);
    const currentBalance = cat?.catalog?.account?.accountBalance ?? null;
    const emailResult = await sendTestLowBalanceAlert({
      recipientEmail: recipient,
      thresholdNaira: config.thresholdNaira,
      currentBalanceNaira: currentBalance,
    });

    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'provider_low_balance_alert_tested',
      resourceType: 'low_balance_alert',
      resourceId: 'virtual_purchases',
      details: { delivered: emailResult.delivered, provider: emailResult.provider },
      req,
    });

    if (!emailResult.delivered) {
      res.status(200).json({
        ok: true,
        delivered: false,
        mail: getMailConfigStatus(),
        message: emailResult.reason
          ? `Notification bell alert created. Email could not be sent: ${emailResult.reason}`
          : 'Notification bell alert created. Configure SMTP or Resend to also receive email alerts.',
      });
      return;
    }

    res.json({
      ok: true,
      delivered: true,
      mail: getMailConfigStatus(),
      message: `Test alert sent to ${recipient} and posted to your notification bell.`,
    });
  } catch (err) {
    console.error('Test low balance alert error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ ok: false, error: 'Unable to send test alert.' });
  }
});

router.get('/pricing', requireAdmin('pricing:manage'), async (_req, res) => {
  const pricing = await loadVirtualPricing();
  res.json({ ok: true, pricing });
});

router.put('/pricing', requireAdmin('pricing:manage'), async (req: AuthRequest, res) => {
  const parsed = virtualPricingUpdateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid pricing configuration.',
    });
    return;
  }

  try {
    const saved = await saveVirtualPricing(parsed.data, req.authUser!.admin?.adminId ?? null);
    await writeAuditLog({
      actorUserId: req.authUser!.id,
      actorRole: req.authUser!.admin?.roleName || 'admin',
      action: 'virtual_purchases_pricing_updated',
      resourceType: 'virtual_pricing',
      resourceId: 'global',
      details: {
        dataGlobalMarkupKobo: saved.dataGlobalMarkupKobo,
        dataGlobalPercent: saved.dataGlobalPercent,
        airtimePercent: saved.airtimePercent,
        cableGlobalFeeKobo: saved.cableGlobalFeeKobo,
        electricityFeeKobo: saved.electricityFeeKobo,
        examGlobalMarkupKobo: saved.examGlobalMarkupKobo,
        dataOverrideCount: Object.keys(saved.dataPlanOverrides).length,
        cableOverrideCount: Object.keys(saved.cablePlanOverrides).length,
        examOverrideCount: Object.keys(saved.examPriceOverrides).length,
      },
      req,
    });
    res.json({ ok: true, pricing: saved, message: 'Virtual Purchases pricing saved.' });
  } catch (err) {
    console.error('Save virtual pricing error:', err instanceof Error ? err.message : 'unknown');
    res.status(500).json({ ok: false, error: 'Unable to save Virtual Purchases pricing.' });
  }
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
      message: result.error || 'Unable to load Virtual Purchases transaction history.',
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
