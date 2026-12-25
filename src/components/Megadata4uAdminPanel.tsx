import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BellRing,
  CheckCircle2,
  CircleAlert,
  Database,
  KeyRound,
  Mail,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';

type Megadata4uAccount = {
  username: string | null;
  fullName: string | null;
  email: string | null;
  phone: string | null;
  userType: string | null;
  walletBalance: number;
  accountBalance: number;
  bonusBalance: number;
  emailVerified: boolean;
  accountVerified: boolean;
};

type Megadata4uStatus = {
  ok: boolean;
  provider: string;
  configured: boolean;
  keyLast4: string | null;
  authScheme: string;
};

type DataPlan = {
  id: number;
  dataplan_id?: string | number;
  plan_type?: string;
  plan_network?: string;
  month_validate?: string;
  plan?: string;
  plan_amount?: string | number;
  priceKobo?: number;
};

type CablePlan = {
  id: number;
  cableplan_id?: string | number;
  cable?: string;
  package?: string;
  plan_amount?: string | number;
  priceKobo?: number;
};

type VirtualPricingConfig = {
  dataGlobalMarkupKobo: number;
  dataGlobalPercent: number;
  airtimePercent: number;
  cableGlobalFeeKobo: number;
  electricityFeeKobo: number;
  examGlobalMarkupKobo: number;
  dataPlanOverrides: Record<string, number>;
  cablePlanOverrides: Record<string, number>;
  examPriceOverrides: Record<string, number>;
  updatedAt: string | null;
};

type LowBalanceAlertConfig = {
  enabled: boolean;
  thresholdNaira: number;
  alertEmail: string;
  cooldownMinutes: number;
  lastAlertSentAt: string | null;
  lastAlertBalanceNaira: number | null;
};

type MailStatus = {
  configured: boolean;
  provider: 'resend' | 'smtp' | 'none';
};

type CatalogResponse = {
  ok: boolean;
  account: Megadata4uAccount | null;
  dataPlans: {
    MTN: DataPlan[];
    AIRTEL: DataPlan[];
    GLO: DataPlan[];
    '9MOBILE': DataPlan[];
  };
  cablePlans: {
    GOTV: CablePlan[];
    DSTV: CablePlan[];
    STARTIMES: CablePlan[];
  };
  examPrices: Record<string, { amount?: number; priceKobo?: number }>;
  airtimePercentages: Record<string, unknown> | null;
  pricing?: VirtualPricingConfig;
};

type HistoryResponse = {
  ok: boolean;
  type: string;
  count: number;
  transactions: Array<Record<string, unknown>>;
};

const EMPTY_PRICING: VirtualPricingConfig = {
  dataGlobalMarkupKobo: 0,
  dataGlobalPercent: 0,
  airtimePercent: 0,
  cableGlobalFeeKobo: 0,
  electricityFeeKobo: 0,
  examGlobalMarkupKobo: 0,
  dataPlanOverrides: {},
  cablePlanOverrides: {},
  examPriceOverrides: {},
  updatedAt: null,
};

function formatNairaFromKobo(kobo: number): string {
  const num = Number(kobo) / 100;
  if (!Number.isFinite(num)) return '—';
  return `₦${num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatProviderNaira(amount: number | string | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '—';
  return `₦${num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function koboToInput(kobo: number): string {
  return (Math.round(kobo) / 100).toString();
}

function parseNairaToKobo(raw: string): number | null {
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 1) return null;
  return Math.round(num * 100);
}

function providerKoboOf(plan: { priceKobo?: number; plan_amount?: string | number }): number {
  if (typeof plan.priceKobo === 'number' && plan.priceKobo > 0) return plan.priceKobo;
  const n = Number(plan.plan_amount ?? 0);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export const Megadata4uAdminPanel: React.FC = () => {
  const [status, setStatus] = useState<Megadata4uStatus | null>(null);
  const [account, setAccount] = useState<Megadata4uAccount | null>(null);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [networkFilter, setNetworkFilter] = useState<'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE'>('MTN');
  const [showAllPlans, setShowAllPlans] = useState(false);
  const [historyType, setHistoryType] = useState<'topup' | 'data' | 'cablesub' | 'billpayment' | 'epin'>('topup');
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [savingPricing, setSavingPricing] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [checkedAt, setCheckedAt] = useState('');

  // Editable pricing state
  const [pricingDraft, setPricingDraft] = useState<VirtualPricingConfig>(EMPTY_PRICING);
  const [dataMarkupNaira, setDataMarkupNaira] = useState('0');
  const [dataPercentInput, setDataPercentInput] = useState('0');
  const [airtimePercentInput, setAirtimePercentInput] = useState('0');
  const [cableFeeNaira, setCableFeeNaira] = useState('0');
  const [electricityFeeNaira, setElectricityFeeNaira] = useState('0');
  const [examMarkupNaira, setExamMarkupNaira] = useState('0');
  const [dirtyPricing, setDirtyPricing] = useState(false);

  // Low provider balance email & bell warning settings
  const [alertEnabled, setAlertEnabled] = useState(true);
  const [alertThresholdNaira, setAlertThresholdNaira] = useState('5000');
  const [alertEmail, setAlertEmail] = useState('');
  const [alertCooldownMinutes, setAlertCooldownMinutes] = useState('60');
  const [alertLastSentAt, setAlertLastSentAt] = useState<string | null>(null);
  const [alertLastBalance, setAlertLastBalance] = useState<number | null>(null);
  const [mailStatus, setMailStatus] = useState<MailStatus | null>(null);
  const [savingAlert, setSavingAlert] = useState(false);
  const [testingAlert, setTestingAlert] = useState(false);

  const hydratePricing = useCallback((cfg: VirtualPricingConfig) => {
    setPricingDraft(cfg);
    setDataMarkupNaira(koboToInput(cfg.dataGlobalMarkupKobo));
    setDataPercentInput(String(cfg.dataGlobalPercent));
    setAirtimePercentInput(String(cfg.airtimePercent));
    setCableFeeNaira(koboToInput(cfg.cableGlobalFeeKobo));
    setElectricityFeeNaira(koboToInput(cfg.electricityFeeKobo));
    setExamMarkupNaira(koboToInput(cfg.examGlobalMarkupKobo));
    setDirtyPricing(false);
  }, []);

  const loadStatusAndCatalog = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, pricingRes, alertRes] = await Promise.all([
        apiRequest<Megadata4uStatus>('/api/admin/megadata4u/status'),
        apiRequest<{ ok: boolean; pricing: VirtualPricingConfig }>('/api/admin/megadata4u/pricing').catch(() => null),
        apiRequest<{ ok: boolean; config: LowBalanceAlertConfig; mail: MailStatus }>(
          '/api/admin/megadata4u/low-balance-alert',
        ).catch(() => null),
      ]);
      setStatus(statusRes);
      if (pricingRes?.pricing) hydratePricing(pricingRes.pricing);
      if (alertRes?.config) {
        setAlertEnabled(alertRes.config.enabled);
        setAlertThresholdNaira(String(alertRes.config.thresholdNaira));
        setAlertEmail(alertRes.config.alertEmail);
        setAlertCooldownMinutes(String(alertRes.config.cooldownMinutes));
        setAlertLastSentAt(alertRes.config.lastAlertSentAt);
        setAlertLastBalance(alertRes.config.lastAlertBalanceNaira);
      }
      if (alertRes?.mail) setMailStatus(alertRes.mail);

      if (statusRes.configured) {
        const catRes = await apiRequest<CatalogResponse>(
          `/api/admin/megadata4u/catalog${forceRefresh ? '?refresh=1' : ''}`,
        );
        setCatalog(catRes);
        if (catRes.account) setAccount(catRes.account);
        if (catRes.pricing && !pricingRes?.pricing) hydratePricing(catRes.pricing);
        setCheckedAt(new Date().toLocaleString());
      } else {
        setCatalog(null);
        setAccount(null);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to connect to Virtual Purchases service.';
      setError(msg);
      showToast({ kind: 'error', text: msg });
    } finally {
      setLoading(false);
    }
  }, [hydratePricing]);

  const loadHistory = useCallback(async (type: string) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const res = await apiRequest<HistoryResponse>(`/api/admin/megadata4u/history?type=${encodeURIComponent(type)}`);
      setHistory(res);
    } catch (err) {
      setHistoryError(err instanceof Error ? err.message : 'Unable to load history.');
      setHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatusAndCatalog(false);
  }, [loadStatusAndCatalog]);

  useEffect(() => {
    if (status?.configured) {
      void loadHistory(historyType);
    }
  }, [historyType, loadHistory, status?.configured]);

  const handleSavePricing = async (overrideDraft?: VirtualPricingConfig) => {
    const base = overrideDraft ?? pricingDraft;
    const payload = {
      dataGlobalMarkupKobo: Math.max(0, Math.round((Number(dataMarkupNaira) || 0) * 100)),
      dataGlobalPercent: Math.min(100, Math.max(-20, Number(dataPercentInput) || 0)),
      airtimePercent: Math.min(50, Math.max(-15, Number(airtimePercentInput) || 0)),
      cableGlobalFeeKobo: Math.max(0, Math.round((Number(cableFeeNaira) || 0) * 100)),
      electricityFeeKobo: Math.max(0, Math.round((Number(electricityFeeNaira) || 0) * 100)),
      examGlobalMarkupKobo: Math.max(0, Math.round((Number(examMarkupNaira) || 0) * 100)),
      dataPlanOverrides: base.dataPlanOverrides,
      cablePlanOverrides: base.cablePlanOverrides,
      examPriceOverrides: base.examPriceOverrides,
    };

    setSavingPricing(true);
    try {
      const res = await apiRequest<{ ok: boolean; pricing: VirtualPricingConfig; message?: string }>(
        '/api/admin/megadata4u/pricing',
        { method: 'PUT', body: JSON.stringify(payload) },
      );
      hydratePricing(res.pricing);
      showToast({
        kind: 'success',
        title: 'Pricing Saved',
        text: res.message || 'Virtual Purchases prices updated for all customers.',
      });
    } catch (err) {
      showToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save pricing.',
      });
    } finally {
      setSavingPricing(false);
    }
  };

  const handleSaveAlertSettings = async () => {
    setSavingAlert(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        config: LowBalanceAlertConfig;
        mail: MailStatus;
        message?: string;
      }>('/api/admin/megadata4u/low-balance-alert', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: alertEnabled,
          thresholdNaira: Math.max(0, Number(alertThresholdNaira) || 0),
          alertEmail: alertEmail.trim(),
          cooldownMinutes: Math.max(5, Math.min(1440, Math.round(Number(alertCooldownMinutes) || 60))),
        }),
      });
      setAlertEnabled(res.config.enabled);
      setAlertThresholdNaira(String(res.config.thresholdNaira));
      setAlertEmail(res.config.alertEmail);
      setAlertCooldownMinutes(String(res.config.cooldownMinutes));
      setMailStatus(res.mail);
      showToast({
        kind: 'success',
        title: 'Alert Settings Saved',
        text: res.message || 'Low provider balance warning settings updated.',
      });
    } catch (err) {
      showToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save alert settings.',
      });
    } finally {
      setSavingAlert(false);
    }
  };

  const handleSendTestAlert = async () => {
    setTestingAlert(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        delivered: boolean;
        mail: MailStatus;
        message: string;
      }>('/api/admin/megadata4u/low-balance-alert/test', {
        method: 'POST',
        body: JSON.stringify({ alertEmail: alertEmail.trim() }),
      });
      setMailStatus(res.mail);
      showToast({
        kind: res.delivered ? 'success' : 'warning',
        title: res.delivered ? 'Test Alert Sent' : 'Bell Alert Created',
        text: res.message,
      });
    } catch (err) {
      showToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Could not send test alert.',
      });
    } finally {
      setTestingAlert(false);
    }
  };

  const setItemOverride = (
    bucket: 'dataPlanOverrides' | 'cablePlanOverrides' | 'examPriceOverrides',
    key: string,
    rawNaira: string,
  ) => {
    setDirtyPricing(true);
    setPricingDraft((prev) => {
      const nextBucket = { ...prev[bucket] };
      const kobo = parseNairaToKobo(rawNaira);
      if (kobo === null) {
        delete nextBucket[key];
      } else {
        nextBucket[key] = kobo;
      }
      return { ...prev, [bucket]: nextBucket };
    });
  };

  const clearItemOverride = (
    bucket: 'dataPlanOverrides' | 'cablePlanOverrides' | 'examPriceOverrides',
    key: string,
  ) => {
    setDirtyPricing(true);
    setPricingDraft((prev) => {
      const nextBucket = { ...prev[bucket] };
      delete nextBucket[key];
      return { ...prev, [bucket]: nextBucket };
    });
  };

  const dataGlobalMarkupKobo = Math.max(0, Math.round((Number(dataMarkupNaira) || 0) * 100));
  const dataGlobalPercent = Math.min(100, Math.max(-20, Number(dataPercentInput) || 0));
  const cableGlobalFeeKobo = Math.max(0, Math.round((Number(cableFeeNaira) || 0) * 100));
  const examGlobalMarkupKobo = Math.max(0, Math.round((Number(examMarkupNaira) || 0) * 100));

  const previewDataPrice = (network: string, planId: number, providerKobo: number) => {
    const key = `${network}:${planId}`;
    const override = pricingDraft.dataPlanOverrides[key];
    if (typeof override === 'number' && override > 0) return { kobo: override, custom: true };
    return {
      kobo: Math.max(100, Math.round(providerKobo * (1 + dataGlobalPercent / 100)) + dataGlobalMarkupKobo),
      custom: false,
    };
  };

  const previewCablePrice = (cable: string, planId: number, providerKobo: number) => {
    const normalized = cable.toUpperCase() === 'STARTIMES' ? 'STARTIME' : cable.toUpperCase();
    const key = `${normalized}:${planId}`;
    const override = pricingDraft.cablePlanOverrides[key] ?? pricingDraft.cablePlanOverrides[`${cable.toUpperCase()}:${planId}`];
    if (typeof override === 'number' && override > 0) return { kobo: override, custom: true };
    return { kobo: Math.max(100, providerKobo + cableGlobalFeeKobo), custom: false };
  };

  const previewExamPrice = (examName: string, providerKobo: number) => {
    const key = examName.toUpperCase();
    const override = pricingDraft.examPriceOverrides[key];
    if (typeof override === 'number' && override > 0) return { kobo: override, custom: true };
    return { kobo: Math.max(100, providerKobo + examGlobalMarkupKobo), custom: false };
  };

  const activeDataPlans = catalog?.dataPlans?.[networkFilter] || [];
  const visibleDataPlans = showAllPlans ? activeDataPlans : activeDataPlans.slice(0, 25);
  const totalDataPlans =
    (catalog?.dataPlans.MTN.length || 0) +
    (catalog?.dataPlans.AIRTEL.length || 0) +
    (catalog?.dataPlans.GLO.length || 0) +
    (catalog?.dataPlans['9MOBILE'].length || 0);
  const examEntries = Object.entries(catalog?.examPrices || {});
  const cableEntries = [
    ...(catalog?.cablePlans.GOTV || []).map((c) => ({ ...c, _bucket: 'GOTV' })),
    ...(catalog?.cablePlans.DSTV || []).map((c) => ({ ...c, _bucket: 'DSTV' })),
    ...(catalog?.cablePlans.STARTIMES || []).map((c) => ({ ...c, _bucket: 'STARTIME' })),
  ];

  const overrideTotal =
    Object.keys(pricingDraft.dataPlanOverrides).length +
    Object.keys(pricingDraft.cablePlanOverrides).length +
    Object.keys(pricingDraft.examPriceOverrides).length;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-[#083D1F] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-200">Catalog &amp; pricing control</p>
            <h2 className="mt-2 text-2xl font-bold">Virtual Purchases</h2>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100/85">
              Set global markups, discounts, service fees, or custom selling prices for any data plan, airtime recharge, cable TV package, electricity bill, or exam PIN.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSavePricing()}
              disabled={savingPricing}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-[#062D17] hover:bg-emerald-400 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingPricing ? 'Saving…' : dirtyPricing ? 'Save Changes' : 'Save Pricing'}
            </button>
            <button
              type="button"
              onClick={() => void loadStatusAndCatalog(true)}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#083D1F] hover:bg-emerald-50 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-emerald-100/90">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Server-enforced customer pricing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> {overrideTotal} custom item price override(s)
          </span>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Activity className="h-4 w-4" /> Connection
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            {loading ? 'Checking…' : account ? 'Connected live' : status?.configured ? 'Token loaded' : 'Not configured'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {checkedAt ? `Checked ${checkedAt}` : status?.keyLast4 ? `Token ••••${status.keyLast4}` : 'Add API token in Secrets'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Wallet className="h-4 w-4" /> Provider wallet
          </div>
          <p className="mt-3 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {account ? formatProviderNaira(account.accountBalance) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {account ? `Bonus: ${formatProviderNaira(account.bonusBalance)}` : 'Wholesale float balance'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <KeyRound className="h-4 w-4" /> Account tier
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{account?.userType || '—'}</p>
          <p className="mt-1 truncate text-xs text-slate-500">
            {account?.username || account?.email || 'Waiting for live check'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Database className="h-4 w-4" /> Live catalog
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            {catalog ? `${totalDataPlans} plans` : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {catalog ? `${cableEntries.length} cable · ${examEntries.length} exam PINs` : 'MTN, Airtel, Glo, 9mobile'}
          </p>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Low Provider Balance Warning Alert Card */}
      <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#083D1F] flex items-center gap-2">
              <BellRing className="h-4 w-4 text-amber-700" />
              Low Provider Balance Email Alert
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Automatically notify your email and admin bell whenever provider float drops below your warning amount. Front-end customers never see your provider balance.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800">
            <input
              type="checkbox"
              checked={alertEnabled}
              onChange={(e) => setAlertEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-[#0D5C2F]"
            />
            {alertEnabled ? 'Alerts Enabled' : 'Alerts Paused'}
          </label>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Warning amount (₦)</span>
            <input
              type="number"
              min="0"
              step="100"
              placeholder="5000"
              value={alertThresholdNaira}
              onChange={(e) => setAlertThresholdNaira(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
            />
            <span className="block text-[11px] text-slate-500">Default: ₦5,000 warning threshold</span>
          </label>

          <label className="space-y-1.5 text-xs sm:col-span-1">
            <span className="font-semibold text-slate-700">Recipient email address</span>
            <input
              type="email"
              placeholder="you@example.com"
              value={alertEmail}
              onChange={(e) => setAlertEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <span className="block text-[11px] text-slate-500">Receives private low-balance warnings</span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Repeat cooldown (minutes)</span>
            <input
              type="number"
              min="5"
              max="1440"
              step="5"
              value={alertCooldownMinutes}
              onChange={(e) => setAlertCooldownMinutes(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
            />
            <span className="block text-[11px] text-slate-500">Avoids repeated emails in short bursts</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="text-[11px] text-slate-600 space-y-0.5">
            {mailStatus && (
              <p>
                Email delivery:{' '}
                <strong className={mailStatus.configured ? 'text-emerald-700' : 'text-amber-800'}>
                  {mailStatus.configured ? `Connected (${mailStatus.provider.toUpperCase()})` : 'Bell only (SMTP/Resend not configured yet)'}
                </strong>
              </p>
            )}
            {alertLastSentAt && (
              <p>
                Last alert sent: {new Date(alertLastSentAt).toLocaleString()}
                {alertLastBalance !== null ? ` (at ${formatProviderNaira(alertLastBalance)})` : ''}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSendTestAlert()}
              disabled={testingAlert || !alertEmail.trim()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              <Mail className="h-3.5 w-3.5" />
              {testingAlert ? 'Sending…' : 'Send Test Alert'}
            </button>
            <button
              type="button"
              onClick={() => void handleSaveAlertSettings()}
              disabled={savingAlert}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C2F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083D1F] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {savingAlert ? 'Saving…' : 'Save Alert Settings'}
            </button>
          </div>
        </div>
      </section>

      {/* Global Pricing Rules Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#083D1F] flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#0D5C2F]" />
              Global Markups, Discounts &amp; Service Fees
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Applies to every item that does not have an individual custom selling price below.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSavePricing()}
            disabled={savingPricing}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0D5C2F] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083D1F] disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            Save All Prices
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Data flat markup (₦)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={dataMarkupNaira}
              onChange={(e) => { setDataMarkupNaira(e.target.value); setDirtyPricing(true); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
            />
            <span className="block text-[11px] text-slate-400">Added to every data plan price</span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Data % adjustment</span>
            <input
              type="number"
              min="-20"
              max="100"
              step="0.5"
              value={dataPercentInput}
              onChange={(e) => { setDataPercentInput(e.target.value); setDirtyPricing(true); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
            />
            <span className="block text-[11px] text-slate-400">Use negative for discount, positive for profit %</span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Airtime % adjustment</span>
            <input
              type="number"
              min="-15"
              max="50"
              step="0.5"
              value={airtimePercentInput}
              onChange={(e) => { setAirtimePercentInput(e.target.value); setDirtyPricing(true); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
            />
            <span className="block text-[11px] text-slate-400">e.g. -2 gives 2% discount · 0 = face value</span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Cable TV service fee (₦)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={cableFeeNaira}
              onChange={(e) => { setCableFeeNaira(e.target.value); setDirtyPricing(true); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
            />
            <span className="block text-[11px] text-slate-400">Added to every GOtv, DStv &amp; Startimes package</span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Electricity service fee (₦)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={electricityFeeNaira}
              onChange={(e) => { setElectricityFeeNaira(e.target.value); setDirtyPricing(true); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
            />
            <span className="block text-[11px] text-slate-400">Added per prepaid/postpaid bill payment</span>
          </label>

          <label className="space-y-1.5 text-xs">
            <span className="font-semibold text-slate-700">Exam PIN markup (₦ per PIN)</span>
            <input
              type="number"
              min="0"
              step="1"
              value={examMarkupNaira}
              onChange={(e) => { setExamMarkupNaira(e.target.value); setDirtyPricing(true); }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
            />
            <span className="block text-[11px] text-slate-400">Added to WAEC, NECO &amp; NABTEB PINs</span>
          </label>
        </div>
      </section>

      {/* Data Plans Table with Inline Custom Price Overrides */}
      {catalog && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[#083D1F]">Data Plan Prices</h3>
              <p className="mt-1 text-xs text-slate-500">
                Leave custom price blank to use the global markup, or enter any exact ₦ selling price ({totalDataPlans} plans).
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['MTN', 'AIRTEL', 'GLO', '9MOBILE'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => { setNetworkFilter(net); setShowAllPlans(false); }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    networkFilter === net
                      ? 'bg-[#083D1F] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {net} ({catalog.dataPlans[net].length})
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead>
                <tr className="border-b text-slate-500">
                  <th className="py-2 pr-3">ID</th>
                  <th className="py-2 pr-3">Bundle</th>
                  <th className="py-2 pr-3">Validity</th>
                  <th className="py-2 pr-3 text-right">Provider Cost</th>
                  <th className="py-2 pr-3 text-right">Customer Price</th>
                  <th className="py-2 pr-3 text-right">Profit</th>
                  <th className="py-2 text-right">Custom Price (₦)</th>
                </tr>
              </thead>
              <tbody>
                {visibleDataPlans.map((p) => {
                  const idNum = Number(p.id ?? p.dataplan_id ?? 0);
                  const key = `${networkFilter}:${idNum}`;
                  const costKobo = providerKoboOf(p);
                  const preview = previewDataPrice(networkFilter, idNum, costKobo);
                  const profitKobo = preview.kobo - costKobo;
                  const overrideVal = pricingDraft.dataPlanOverrides[key];
                  return (
                    <tr key={key} className="border-b last:border-0 hover:bg-slate-50/70">
                      <td className="py-2 pr-3 font-mono text-slate-500">{idNum}</td>
                      <td className="py-2 pr-3">
                        <span className="font-medium text-slate-900">{String(p.plan || '—')}</span>
                        <span className="ml-1.5 text-[11px] text-slate-500">{String(p.plan_type || '')}</span>
                      </td>
                      <td className="py-2 pr-3 text-slate-600">{String(p.month_validate || '—')}</td>
                      <td className="py-2 pr-3 text-right font-mono text-slate-600 tabular-nums">
                        {formatNairaFromKobo(costKobo)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono font-semibold text-[#083D1F] tabular-nums">
                        {formatNairaFromKobo(preview.kobo)}
                      </td>
                      <td className={`py-2 pr-3 text-right font-mono font-semibold tabular-nums ${profitKobo >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {profitKobo >= 0 ? '+' : ''}{formatNairaFromKobo(profitKobo)}
                      </td>
                      <td className="py-2 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            placeholder={koboToInput(preview.kobo)}
                            value={overrideVal !== undefined ? koboToInput(overrideVal) : ''}
                            onChange={(e) => setItemOverride('dataPlanOverrides', key, e.target.value)}
                            className={`w-24 rounded-lg border px-2 py-1 text-right font-mono text-xs focus:border-[#0D5C2F] focus:outline-none ${
                              preview.custom ? 'border-[#0D5C2F] bg-[#EEF6F1] font-semibold' : 'border-slate-300'
                            }`}
                          />
                          {preview.custom && (
                            <button
                              type="button"
                              title="Reset to default markup"
                              onClick={() => clearItemOverride('dataPlanOverrides', key)}
                              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {activeDataPlans.length > 25 && (
              <button
                type="button"
                onClick={() => setShowAllPlans((v) => !v)}
                className="mt-3 text-xs font-semibold text-[#0D5C2F] hover:underline"
              >
                {showAllPlans ? 'Show fewer plans' : `Show all ${activeDataPlans.length} ${networkFilter} plans`}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Exam PINs & Cable TV Packages with Inline Custom Price Overrides */}
      {catalog && (examEntries.length > 0 || cableEntries.length > 0) && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-[#083D1F]">Exam PIN Prices</h3>
            <p className="mt-0.5 text-xs text-slate-500">Edit selling price per WAEC, NECO, or NABTEB PIN.</p>
            <div className="mt-3 divide-y divide-slate-100">
              {examEntries.map(([name, info]) => {
                const costKobo =
                  typeof info?.priceKobo === 'number' && info.priceKobo > 0
                    ? info.priceKobo
                    : Math.round(Number(info?.amount ?? 0) * 100);
                const preview = previewExamPrice(name, costKobo);
                const overrideVal = pricingDraft.examPriceOverrides[name.toUpperCase()];
                return (
                  <div key={name} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{name}</p>
                      <p className="text-[11px] text-slate-500">
                        Cost {formatNairaFromKobo(costKobo)} · Selling <span className="font-semibold text-[#083D1F]">{formatNairaFromKobo(preview.kobo)}</span>
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-xs text-slate-400">₦</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder={koboToInput(preview.kobo)}
                        value={overrideVal !== undefined ? koboToInput(overrideVal) : ''}
                        onChange={(e) => setItemOverride('examPriceOverrides', name.toUpperCase(), e.target.value)}
                        className={`w-28 rounded-lg border px-2.5 py-1.5 text-right font-mono text-xs focus:border-[#0D5C2F] focus:outline-none ${
                          preview.custom ? 'border-[#0D5C2F] bg-[#EEF6F1] font-semibold' : 'border-slate-300'
                        }`}
                      />
                      {preview.custom && (
                        <button
                          type="button"
                          title="Reset to default markup"
                          onClick={() => clearItemOverride('examPriceOverrides', name.toUpperCase())}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-[#083D1F]">Cable TV Package Prices</h3>
            <p className="mt-0.5 text-xs text-slate-500">Override any GOtv, DStv, or Startimes package price.</p>
            <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
              {cableEntries.map((c) => {
                const idNum = Number(c.id ?? c.cableplan_id ?? 0);
                const key = `${c._bucket}:${idNum}`;
                const costKobo = providerKoboOf(c);
                const preview = previewCablePrice(c._bucket, idNum, costKobo);
                const overrideVal = pricingDraft.cablePlanOverrides[key];
                return (
                  <div key={key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{String(c.package || 'Package')}</p>
                      <p className="text-slate-500">
                        {String(c.cable || c._bucket)} · Cost {formatNairaFromKobo(costKobo)} · Sell {formatNairaFromKobo(preview.kobo)}
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-slate-400">₦</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        placeholder={koboToInput(preview.kobo)}
                        value={overrideVal !== undefined ? koboToInput(overrideVal) : ''}
                        onChange={(e) => setItemOverride('cablePlanOverrides', key, e.target.value)}
                        className={`w-24 rounded-lg border bg-white px-2 py-1 text-right font-mono text-xs focus:border-[#0D5C2F] focus:outline-none ${
                          preview.custom ? 'border-[#0D5C2F] bg-[#EEF6F1] font-semibold' : 'border-slate-300'
                        }`}
                      />
                      {preview.custom && (
                        <button
                          type="button"
                          title="Reset to default fee"
                          onClick={() => clearItemOverride('cablePlanOverrides', key)}
                          className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {status?.configured && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[#083D1F]">Virtual Purchases History</h3>
              <p className="mt-1 text-xs text-slate-500">
                Latest provider orders (separate from the SmartVarfy customer wallet ledger).
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { id: 'topup', label: 'Airtime' },
                { id: 'data', label: 'Data' },
                { id: 'cablesub', label: 'Cable' },
                { id: 'billpayment', label: 'Electricity' },
                { id: 'epin', label: 'Exam PINs' },
              ] as const).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setHistoryType(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    historyType === item.id
                      ? 'bg-[#083D1F] text-white'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {historyLoading && <p className="mt-4 text-xs text-slate-500">Loading {historyType} history…</p>}
          {historyError && (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {historyError}
            </p>
          )}
          {!historyLoading && !historyError && history && history.transactions.length === 0 && (
            <p className="mt-4 text-xs text-slate-500">No {historyType} transactions recorded yet.</p>
          )}
          {!historyLoading && !historyError && history && history.transactions.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead>
                  <tr className="border-b text-slate-500">
                    <th className="py-2 pr-3">Ref</th>
                    <th className="py-2 pr-3">Details</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {history.transactions.slice(0, 20).map((row, idx) => (
                    <tr key={String(row['id'] ?? row['ident'] ?? idx)} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-mono text-slate-600">{String(row['ident'] ?? row['id'] ?? '—')}</td>
                      <td className="py-2 pr-3 text-slate-800">
                        {String(row['plan_name'] ?? row['plan_network'] ?? row['network_name'] ?? row['disco_name'] ?? row['exam_name'] ?? row['package'] ?? historyType)}
                      </td>
                      <td className="py-2 pr-3 font-medium text-slate-700">{String(row['Status'] ?? row['status'] ?? '—')}</td>
                      <td className="py-2 text-right font-mono font-semibold text-[#083D1F]">
                        {formatProviderNaira((row['paid_amount'] ?? row['plan_amount'] ?? row['amount']) as string | number | undefined)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
