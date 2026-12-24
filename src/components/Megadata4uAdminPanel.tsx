import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CircleAlert,
  Clock3,
  Database,
  GraduationCap,
  History,
  KeyRound,
  Lightbulb,
  MessageSquare,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tv,
  Wallet,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

type Megadata4uModule = {
  key: string;
  name: string;
  detail: string;
  state: string;
};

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
  keyEnvName: string | null;
  keyLast4: string | null;
  baseUrl: string;
  baseUrlValid: boolean;
  baseUrlError: string | null;
  authScheme: string;
  environment: string;
  accountEndpointConfigured: boolean;
  accountEndpointPath: string;
  purchasesEnabled: boolean;
  modules: Megadata4uModule[];
};

type DataPlan = {
  id?: number;
  dataplan_id?: string | number;
  plan_type?: string;
  plan_network?: string;
  month_validate?: string;
  plan?: string;
  plan_amount?: string | number;
};

type CablePlan = {
  id?: number;
  cableplan_id?: string | number;
  cable?: string;
  package?: string;
  plan_amount?: string | number;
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
  examPrices: Record<string, { amount?: number }>;
  airtimePercentages: Record<string, unknown> | null;
};

type HistoryResponse = {
  ok: boolean;
  type: string;
  count: number;
  transactions: Array<Record<string, unknown>>;
};

function moduleIcon(key: string) {
  switch (key) {
    case 'data':
      return Zap;
    case 'airtime':
    case 'recharge_card':
      return Smartphone;
    case 'cable':
      return Tv;
    case 'electricity':
      return Lightbulb;
    case 'education':
      return GraduationCap;
    case 'sms':
      return MessageSquare;
    case 'balance':
      return Wallet;
    case 'history':
      return History;
    default:
      return Database;
  }
}

function formatProviderNaira(amount: number | string | undefined) {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return '—';
  return `₦${num.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export const Megadata4uAdminPanel: React.FC = () => {
  const [status, setStatus] = useState<Megadata4uStatus | null>(null);
  const [account, setAccount] = useState<Megadata4uAccount | null>(null);
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [networkFilter, setNetworkFilter] = useState<'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE'>('MTN');
  const [historyType, setHistoryType] = useState<'topup' | 'data' | 'cablesub' | 'billpayment' | 'epin'>('topup');
  const [history, setHistory] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [checkedAt, setCheckedAt] = useState('');

  const loadStatusAndCatalog = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setCatalogLoading(true);
    setError('');
    try {
      const statusRes = await apiRequest<Megadata4uStatus>('/api/admin/megadata4u/status');
      setStatus(statusRes);

      if (statusRes.configured) {
        const catRes = await apiRequest<CatalogResponse>(
          `/api/admin/megadata4u/catalog${forceRefresh ? '?refresh=1' : ''}`,
        );
        setCatalog(catRes);
        if (catRes.account) setAccount(catRes.account);
        setCheckedAt(new Date().toLocaleString());
      } else {
        setCatalog(null);
        setAccount(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect to Megadata4u.');
    } finally {
      setLoading(false);
      setCatalogLoading(false);
    }
  }, []);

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

  const activeDataPlans = catalog?.dataPlans?.[networkFilter] || [];
  const totalDataPlans =
    (catalog?.dataPlans.MTN.length || 0) +
    (catalog?.dataPlans.AIRTEL.length || 0) +
    (catalog?.dataPlans.GLO.length || 0) +
    (catalog?.dataPlans['9MOBILE'].length || 0);
  const examEntries = Object.entries(catalog?.examPrices || {});
  const cableEntries = [
    ...(catalog?.cablePlans.GOTV || []),
    ...(catalog?.cablePlans.DSTV || []),
    ...(catalog?.cablePlans.STARTIMES || []),
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-[#083D1F] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-200">VTU provider integration</p>
            <h2 className="mt-2 text-2xl font-bold">Megadata4u Services</h2>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100/85">
              Live Megadata4u provider wallet, data plans, cable packages, exam prices, and order history. Customer VTU purchases are active with PIN verification and automatic refunds on failed orders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadStatusAndCatalog(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#083D1F] hover:bg-emerald-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh live data
          </button>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-emerald-100/90">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5" /> Server-side token ({status?.keyEnvName || 'MEGADATA4U_API_TOKEN'})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-3.5 w-3.5" /> Live customer purchases active (PIN + atomic wallet settlement)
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
            {checkedAt ? `Checked ${checkedAt}` : status?.keyLast4 ? `Token ••••${status.keyLast4} (${status.authScheme})` : 'Add MEGADATA4U_API_TOKEN'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Wallet className="h-4 w-4" /> Megadata4u wallet
          </div>
          <p className="mt-3 font-mono text-lg font-semibold text-slate-900 tabular-nums">
            {account ? formatProviderNaira(account.accountBalance) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {account ? `Bonus: ${formatProviderNaira(account.bonusBalance)}` : 'Provider wallet balance'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <KeyRound className="h-4 w-4" /> Account tier
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            {account?.userType || '—'}
          </p>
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

      {catalog && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[#083D1F]">Live data plan catalogue</h3>
              <p className="mt-1 text-xs text-slate-500">
                Fetched directly from Megadata4u ({totalDataPlans} plans across 4 networks). Read-only until purchase POST payloads are enabled.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['MTN', 'AIRTEL', 'GLO', '9MOBILE'] as const).map((net) => (
                <button
                  key={net}
                  type="button"
                  onClick={() => setNetworkFilter(net)}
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
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead>
                <tr className="border-b text-slate-500">
                  <th className="py-2 pr-3">Plan ID</th>
                  <th className="py-2 pr-3">Type</th>
                  <th className="py-2 pr-3">Bundle</th>
                  <th className="py-2 pr-3">Validity</th>
                  <th className="py-2 text-right">Provider price</th>
                </tr>
              </thead>
              <tbody>
                {activeDataPlans.slice(0, 20).map((p, i) => (
                  <tr key={String(p.dataplan_id ?? p.id ?? i)} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-mono text-slate-600">{String(p.dataplan_id ?? p.id ?? '—')}</td>
                    <td className="py-2 pr-3">{String(p.plan_type || '—')}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{String(p.plan || '—')}</td>
                    <td className="py-2 pr-3 text-slate-600">{String(p.month_validate || '—')}</td>
                    <td className="py-2 text-right font-mono font-semibold text-[#083D1F]">
                      {formatProviderNaira(p.plan_amount)}
                    </td>
                  </tr>
                ))}
                {!catalogLoading && activeDataPlans.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      No plans returned for {networkFilter}.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            {activeDataPlans.length > 20 && (
              <p className="mt-2 text-xs text-slate-500">
                Showing first 20 of {activeDataPlans.length} {networkFilter} plans.
              </p>
            )}
          </div>
        </section>
      )}

      {catalog && (examEntries.length > 0 || cableEntries.length > 0) && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-[#083D1F]">Exam PIN prices</h3>
            <div className="mt-3 divide-y divide-slate-100">
              {examEntries.map(([name, info]) => (
                <div key={name} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium text-slate-900">{name}</span>
                  <span className="font-mono font-semibold text-[#083D1F]">{formatProviderNaira(info?.amount)}</span>
                </div>
              ))}
              {examEntries.length === 0 && <p className="py-3 text-xs text-slate-500">No exam prices returned.</p>}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-semibold text-[#083D1F]">Cable TV packages</h3>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto pr-1">
              {cableEntries.map((c, i) => (
                <div key={String(c.cableplan_id ?? c.id ?? i)} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{String(c.package || 'Package')}</p>
                    <p className="text-slate-500">{String(c.cable || 'Cable')} · ID {String(c.cableplan_id ?? c.id ?? '—')}</p>
                  </div>
                  <span className="font-mono font-semibold text-[#083D1F]">{formatProviderNaira(c.plan_amount)}</span>
                </div>
              ))}
              {cableEntries.length === 0 && <p className="py-3 text-xs text-slate-500">No cable packages returned.</p>}
            </div>
          </div>
        </section>
      )}

      {status?.configured && (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[#083D1F]">Megadata4u transaction history</h3>
              <p className="mt-1 text-xs text-slate-500">
                Latest provider orders (separate from the SmartVerify customer wallet ledger).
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
                      : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {historyError && (
            <p role="alert" className="mt-3 text-xs text-amber-800">{historyError}</p>
          )}
          {historyLoading ? (
            <p className="mt-4 text-xs text-slate-500">Loading provider history…</p>
          ) : history && history.transactions.length > 0 ? (
            <div className="mt-4 space-y-2">
              {history.transactions.map((tx, i) => (
                <div key={String(tx['id'] ?? tx['ident'] ?? i)} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {String(tx['plan_network'] || tx['network_name'] || tx['cablename'] || tx['disco_name'] || tx['exam_name'] || historyType.toUpperCase())}
                      {tx['plan_name'] ? ` · ${String(tx['plan_name'])}` : ''}
                    </p>
                    <p className="mt-0.5 text-slate-500">
                      ID: {String(tx['ident'] ?? tx['id'] ?? '—')} · Recipient: {String(tx['mobile_number'] || tx['phone_number'] || tx['smart_card_number'] || tx['meter_number'] || '—')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-slate-900">
                      {formatProviderNaira(String(tx['plan_amount'] ?? tx['paid_amount'] ?? tx['amount'] ?? 0))}
                    </p>
                    <p className="mt-0.5 uppercase text-slate-600">{String(tx['Status'] || tx['status'] || 'unknown')}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-xs text-slate-500">No {historyType} transactions recorded on your Megadata4u account yet.</p>
          )}
        </section>
      )}

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-[#083D1F]">Service modules</h3>
            <p className="mt-1 text-xs text-slate-500">
              Account, catalogue, and history are connected live. Purchase POST calls remain paused until field contracts are confirmed.
            </p>
          </div>
          <span className="text-xs text-slate-500">{status?.modules.length ?? 9} modules</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(status?.modules ?? []).map((module) => {
            const Icon = moduleIcon(module.key);
            const isConnected = module.state.toLowerCase().includes('connected');
            return (
              <article key={module.key} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-[#0D5C2F]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${isConnected ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {isConnected ? <CheckCircle2 className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
                    {isConnected ? 'Live read-only' : 'Pending docs'}
                  </span>
                </div>
                <h4 className="mt-3 text-sm font-semibold text-slate-900">{module.name}</h4>
                <p className="mt-1 text-xs text-slate-500">{module.detail}</p>
                <p className="mt-3 border-t border-slate-100 pt-2 text-[11px] text-slate-500">{module.state}</p>
              </article>
            );
          })}
        </div>
      </section>

      <p className="text-xs text-slate-500">
        SmartVerify wallet balances, Paystack deposits, dedicated virtual accounts, and Hubbu identity verification remain completely separate from the Megadata4u provider wallet.
      </p>
    </div>
  );
};
