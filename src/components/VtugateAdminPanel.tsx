import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity, CheckCircle2, CircleAlert, Clock3, Database, Gift, Globe2,
  GraduationCap, History, Lightbulb, MessageSquare, RefreshCw, Smartphone,
  Tv, Wallet, Zap,
} from 'lucide-react';
import { apiRequest, formatNaira } from '../lib/api.ts';

type Account = {
  business_name?: string;
  email?: string;
  phone?: string;
  wallet_balance?: number;
  account_status?: string;
  kyc_status?: string;
  date_registered?: string;
  virtual_accounts?: Array<{ provider?: string; bank_name?: string; acct_num?: string; acct_name?: string }>;
};

const modules = [
  { name: 'Transaction History', detail: 'Provider transaction records and status checks', icon: History, state: 'Read-only monitoring available' },
  { name: 'Airtime', detail: 'MTN, Airtel, Glo and 9mobile top-ups', icon: Smartphone, state: 'Awaiting purchase contract' },
  { name: 'Bulk Airtime', detail: 'Submit and track airtime batches', icon: LayersIcon, state: 'Awaiting batch contract' },
  { name: 'Bulk Batches', detail: 'Batch records, results and reconciliation', icon: Database, state: 'Awaiting batch contract' },
  { name: 'Data', detail: 'Network data plans and subscriptions', icon: Zap, state: 'Live plan catalogue available · purchase disabled' },
  { name: 'Cable TV', detail: 'Cable subscription and smart-card validation', icon: Tv, state: 'Live package catalogue available · purchase disabled' },
  { name: 'Electricity', detail: 'Meter validation and electricity tokens', icon: Lightbulb, state: 'Awaiting service contract' },
  { name: 'Education', detail: 'Education pins and examination services', icon: GraduationCap, state: 'Education price lookup available · purchase disabled' },
  { name: 'SMS', detail: 'SMS products and delivery history', icon: MessageSquare, state: 'Awaiting service contract' },
  { name: 'International', detail: 'International airtime and supported services', icon: Globe2, state: 'Awaiting service contract' },
  { name: 'Sell Gift Cards', detail: 'Gift-card sale and submission workflow', icon: Gift, state: 'Awaiting service contract' },
  { name: 'Gift Card Balance', detail: 'Gift-card balance checks', icon: Wallet, state: 'Awaiting service contract' },
] as const;

// Kept separate to avoid relying on an icon that may not exist in older lucide builds.
function LayersIcon(props: React.ComponentProps<typeof Database>) { return <Database {...props} />; }

export const VtugateAdminPanel: React.FC = () => {
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkedAt, setCheckedAt] = useState('');
  const [serviceType, setServiceType] = useState('airtime');
  const [services, setServices] = useState<Array<Record<string, unknown>>>([]);
  const [serviceMode, setServiceMode] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [catalogError, setCatalogError] = useState('');
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [educationPrice, setEducationPrice] = useState<Record<string, unknown> | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [plansLoading, setPlansLoading] = useState(false);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [historyError, setHistoryError] = useState('');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [statusReference, setStatusReference] = useState('');
  const [statusResult, setStatusResult] = useState<Record<string, unknown> | null>(null);
  const [statusError, setStatusError] = useState('');

  const loadAccount = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest<{ ok: boolean; message?: string; account?: Account }>('/api/admin/vtugate/account-details');
      if (!result.ok || !result.account) throw new Error(result.message || 'VTUGate account details were not returned.');
      setAccount(result.account);
      setCheckedAt(new Date().toLocaleString());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to VTUGate.');
      setAccount(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadAccount(); }, [loadAccount]);
  const loadServices = useCallback(async () => {
    setCatalogLoading(true); setCatalogError('');
    try {
      const r = await apiRequest<{ ok: boolean; services?: Array<Record<string, unknown>>; mode?: string; message?: string }>(`/api/admin/vtugate/services?service_type=${encodeURIComponent(serviceType)}`);
      if (!r.ok || !r.services) throw new Error(r.message || 'Service catalogue unavailable.');
      setServices(r.services); setServiceMode(r.mode || '');
      setSelectedServiceId(r.services[0]?.['service_id'] ? String(r.services[0]['service_id']) : '');
    } catch (e) { setCatalogError(e instanceof Error ? e.message : 'Unable to load catalogue.'); setServices([]); setSelectedServiceId(''); setServiceMode(''); }
    finally { setCatalogLoading(false); }
  }, [serviceType]);
  const loadPlans = useCallback(async () => {
    setPlans([]); setEducationPrice(null);
    if (!selectedServiceId || !['data','tv','education'].includes(serviceType)) return;
    setPlansLoading(true);
    try {
      if (serviceType === 'data' || serviceType === 'tv') {
        const path = serviceType === 'data' ? 'data-plans' : 'cable-plans';
        const r = await apiRequest<{ ok: boolean; plans?: Array<Record<string, unknown>>; message?: string }>(`/api/admin/vtugate/${path}?service_id=${encodeURIComponent(selectedServiceId)}`);
        if (!r.ok || !r.plans) throw new Error(r.message || 'Plans unavailable.'); setPlans(r.plans);
      } else {
        const r = await apiRequest<{ ok: boolean; price?: Record<string, unknown>; message?: string }>(`/api/admin/vtugate/education-price?service_id=${encodeURIComponent(selectedServiceId)}`);
        if (!r.ok || !r.price) throw new Error(r.message || 'Education price unavailable.'); setEducationPrice(r.price);
      }
    } catch (e) { setCatalogError(e instanceof Error ? e.message : 'Unable to load products.'); }
    finally { setPlansLoading(false); }
  }, [selectedServiceId, serviceType]);
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true); setHistoryError('');
    try { const r = await apiRequest<{ ok: boolean; transactions?: Array<Record<string, unknown>>; message?: string }>('/api/admin/vtugate/transaction-history?page=1&per_page=15&sort_by=created_at&order=desc'); if (!r.ok || !r.transactions) throw new Error(r.message || 'History unavailable.'); setHistory(r.transactions); }
    catch (e) { setHistoryError(e instanceof Error ? e.message : 'Unable to load history.'); setHistory([]); }
    finally { setHistoryLoading(false); }
  }, []);
  const lookupStatus = useCallback(async () => {
    const v = statusReference.trim(); if (!v) { setStatusError('Enter a transaction ID or external reference.'); return; }
    setStatusError(''); setStatusResult(null);
    try { const body = /^\d+$/.test(v) ? { transaction_id: Number(v), requery: false } : { external_reference: v, requery: false }; const r = await apiRequest<{ ok: boolean; transaction?: Record<string, unknown>; message?: string }>('/api/admin/vtugate/transaction-status', { method: 'POST', body: JSON.stringify(body) }); if (!r.ok || !r.transaction) throw new Error(r.message || 'Status unavailable.'); setStatusResult(r.transaction); }
    catch (e) { setStatusError(e instanceof Error ? e.message : 'Unable to check status.'); }
  }, [statusReference]);
  useEffect(() => { void loadServices(); }, [loadServices]);
  useEffect(() => { void loadPlans(); }, [loadPlans]);
  useEffect(() => { void loadHistory(); }, [loadHistory]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-[#083D1F] text-white p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-200">Provider integration</p>
            <h2 className="mt-2 text-2xl font-bold">VTUGate Services</h2>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100/85">Manage the VTUGate provider connection and monitor its service modules from SmartVerify.</p>
          </div>
          <button type="button" onClick={() => void loadAccount()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#083D1F] disabled:opacity-60">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh account
          </button>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-white/15 px-3 py-1.5">API key: server-side secret</span>
          <span className="rounded-full bg-white/15 px-3 py-1.5">Account details: read-only check</span>
        </div>
      </section>

      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:col-span-2 xl:col-span-1">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Activity className="h-4 w-4" /> Connection status</div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{loading ? 'Checking…' : account ? 'Account connected' : 'Not verified'}</p>
          <p className="mt-1 text-xs text-slate-500">{checkedAt ? `Last checked ${checkedAt}` : 'No successful check yet'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Wallet className="h-4 w-4" /> VTUGate wallet</div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{account?.wallet_balance !== undefined ? formatNaira(Math.round(account.wallet_balance * 100)) : '—'}</p>
          <p className="mt-1 text-xs text-slate-500">Provider balance · NGN</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><CheckCircle2 className="h-4 w-4" /> Account status</div>
          <p className="mt-3 text-lg font-semibold text-slate-900">{account?.account_status || '—'}</p>
          <p className="mt-1 text-xs text-slate-500">KYC: {account?.kyc_status || '—'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500"><Database className="h-4 w-4" /> Service modules</div>
          <p className="mt-3 text-lg font-semibold text-slate-900">12 modules</p>
          <p className="mt-1 text-xs text-slate-500">Integration checklist</p>
        </div>
      </section>

      {error && <div role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /> <span>{error} Check the Cloud Run revision and server secret configuration.</span></div>}

      {account && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="font-semibold text-[#083D1F]">VTUGate account details</h3>
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div><p className="text-xs text-slate-500">Business</p><p className="font-medium">{account.business_name || '—'}</p></div>
            <div><p className="text-xs text-slate-500">Email</p><p className="font-medium break-all">{account.email || '—'}</p></div>
            <div><p className="text-xs text-slate-500">Phone</p><p className="font-medium">{account.phone || '—'}</p></div>
            <div><p className="text-xs text-slate-500">Registered</p><p className="font-medium">{account.date_registered || '—'}</p></div>
          </div>
          {account.virtual_accounts?.length ? (
            <div className="mt-5 border-t border-slate-100 pt-4">
              <h4 className="text-sm font-semibold">VTUGate virtual accounts</h4>
              <div className="mt-2 space-y-2">{account.virtual_accounts.map((v, i) => <div key={i} className="rounded-lg bg-slate-50 p-3 text-xs"><p className="font-semibold">{v.bank_name || v.provider || 'Bank account'}</p><p>{v.acct_name || '—'} · {v.acct_num || '—'}</p></div>)}</div>
            </div>
          ) : null}
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold text-[#083D1F]">Live VTUGate service catalogue</h3><p className="mt-1 text-xs text-slate-500">Read-only provider catalogue. No purchases or wallet deductions are enabled.</p></div><button type="button" onClick={() => void loadServices()} disabled={catalogLoading} className="rounded-lg border px-3 py-2 text-xs font-semibold">{catalogLoading ? 'Loading…' : 'Refresh services'}</button></div>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">Service category<select value={serviceType} onChange={(e) => setServiceType(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"><option value="airtime">Airtime</option><option value="data">Data</option><option value="tv">Cable TV</option><option value="electricity">Electricity</option><option value="education">Education</option><option value="sms">SMS</option></select></label>
          <label className="text-xs font-medium text-slate-600">Provider service<select value={selectedServiceId} onChange={(e) => setSelectedServiceId(e.target.value)} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{services.map((s, i) => <option key={String(s['service_id'] ?? i)} value={String(s['service_id'] ?? '')}>{String(s['network_name'] || s['provider'] || 'Service')} · ID {String(s['service_id'] ?? '—')}</option>)}</select></label>
        </div>
        {serviceMode && <p className="mt-3 text-xs text-emerald-800">VTUGate mode: <strong>{serviceMode === 'api_key' ? 'API key · service fees apply' : 'Managed · commission applies'}</strong></p>}
        {catalogError && <p role="alert" className="mt-3 text-sm text-amber-800">{catalogError}</p>}
        {services.length > 0 && <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[460px] text-left text-xs"><thead><tr className="border-b text-slate-500"><th className="py-2 pr-3">ID</th><th className="py-2 pr-3">Provider</th><th className="py-2 pr-3">Network</th><th className="py-2 pr-3">Fee / commission</th></tr></thead><tbody>{services.map((s, i) => <tr key={String(s['service_id'] ?? i)} className="border-b last:border-0"><td className="py-2 pr-3">{String(s['service_id'] ?? '—')}</td><td className="py-2 pr-3">{String(s['provider'] ?? '—')}</td><td className="py-2 pr-3">{String(s['network_name'] ?? '—')}</td><td className="py-2 pr-3">{serviceMode === 'api_key' ? String(s['service_fee'] ?? '—') + ' ' + String(s['service_fee_type'] ?? '') : String(s['commission_value'] ?? '—') + ' ' + String(s['commission_type'] ?? '')}</td></tr>)}</tbody></table></div>}
        {['data','tv','education'].includes(serviceType) && <div className="mt-5 border-t border-slate-100 pt-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-sm font-semibold text-[#083D1F]">{serviceType === 'data' ? 'Data plans' : serviceType === 'tv' ? 'Cable TV packages' : 'Education price'}</h4><button type="button" onClick={() => void loadPlans()} disabled={plansLoading || !selectedServiceId} className="rounded-lg border px-3 py-2 text-xs font-semibold">{plansLoading ? 'Loading…' : 'Refresh products'}</button></div>
          {plans.length > 0 && <div className="mt-3 space-y-2">{plans.map((p, i) => <div key={String(p['code'] ?? i)} className="rounded-lg bg-slate-50 p-3 text-xs"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold text-slate-900">{String(p['name'] ?? 'Plan')}</p><p className="mt-1 text-slate-500">Code: {String(p['code'] ?? '—')} · Service ID: {String(p['service_id'] ?? '—')}</p>{typeof p['delivery_comment'] === 'string' && <p className="mt-1 text-slate-500">{p['delivery_comment']}</p>}</div><p className="font-semibold">₦{Number(p['price'] ?? 0).toLocaleString('en-NG')}</p></div>{p['delivery_rate'] !== undefined && <p className="mt-1 text-slate-500">Delivery rate: {p['delivery_rate'] === null ? 'No history yet' : String(p['delivery_rate']) + '%'}</p>}</div>)}</div>}
          {educationPrice && <div className="mt-3 rounded-lg bg-slate-50 p-4 text-sm"><p className="font-semibold">{String(educationPrice['type'] ?? educationPrice['description'] ?? 'Education product')}</p><p className="mt-1 text-lg font-bold">₦{Number(educationPrice['price'] ?? 0).toLocaleString('en-NG')}</p></div>}
        </div>}
      </section>
      <section className="rounded-xl border border-slate-200 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold text-[#083D1F]">VTUGate transaction history</h3><p className="mt-1 text-xs text-slate-500">Latest 15 provider records; separate from the SmartVerify customer wallet ledger.</p></div><button type="button" onClick={() => void loadHistory()} disabled={historyLoading} className="rounded-lg border px-3 py-2 text-xs font-semibold">{historyLoading ? 'Loading…' : 'Refresh history'}</button></div>{historyError && <p role="alert" className="mt-3 text-sm text-amber-800">{historyError}</p>}{history.map((tx, i) => <div key={String(tx['transaction_id'] ?? tx['external_reference'] ?? i)} className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-xs"><div><p className="font-semibold">{String(tx['service_type'] ?? 'Transaction')} · {String(tx['network'] ?? '—')}</p><p className="mt-1 text-slate-500">ID: {String(tx['transaction_id'] ?? '—')} · Ref: {String(tx['external_reference'] ?? '—')}</p><p className="mt-1 text-slate-500">Recipient: {String(tx['recipient'] ?? '—')} · {String(tx['created_at'] ?? '—')}</p></div><div className="text-right"><p className="font-semibold">₦{Number(tx['amount'] ?? 0).toLocaleString('en-NG')}</p><p className="mt-1 uppercase">{String(tx['status'] ?? 'unknown')}</p></div></div>)}</section>
      <section className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-semibold text-[#083D1F]">Transaction status lookup</h3><p className="mt-1 text-xs text-slate-500">Database-only lookup (requery=false); no upstream provider reconciliation is triggered.</p><div className="mt-3 flex flex-wrap gap-2"><input value={statusReference} onChange={(e) => setStatusReference(e.target.value)} placeholder="Transaction ID or external reference" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" /><button type="button" onClick={() => void lookupStatus()} className="rounded-lg bg-[#0D5C2F] px-4 py-2 text-sm font-semibold text-white">Check status</button></div>{statusError && <p role="alert" className="mt-2 text-sm text-amber-800">{statusError}</p>}{statusResult && <pre className="mt-3 max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-emerald-100">{JSON.stringify(statusResult, null, 2)}</pre>}</section>
      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div><h3 className="font-semibold text-[#083D1F]">Service modules</h3><p className="mt-1 text-xs text-slate-500">Catalogue and monitoring are connected where documented; purchases remain disabled until wallet settlement safeguards are implemented.</p></div>
          <span className="text-xs text-slate-500">12 categories</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {modules.map((module) => {
            const Icon = module.icon;
            return <article key={module.name} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-2"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-[#0D5C2F]"><Icon className="h-4 w-4" /></div><span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800"><Clock3 className="h-3 w-3" /> Pending API contract</span></div>
              <h4 className="mt-3 text-sm font-semibold text-slate-900">{module.name}</h4>
              <p className="mt-1 text-xs text-slate-500">{module.detail}</p>
              <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">{module.state}</p>
            </article>;
          })}
        </div>
      </section>
      <p className="text-xs text-slate-500">SmartVerify wallet, Paystack deposits and existing dedicated virtual bank accounts remain separate from the VTUGate provider wallet.</p>
    </div>
  );
};
