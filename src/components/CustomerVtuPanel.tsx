import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  Clock3,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { apiRequest, formatDateTime, formatNaira, generateIdempotencyKey } from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';

type VtuTab = 'data' | 'airtime' | 'cable' | 'electricity' | 'exam' | 'history';
type NetworkCode = 'MTN' | 'AIRTEL' | 'GLO' | '9MOBILE';
type CableCode = 'GOTV' | 'DSTV' | 'STARTIME';

const NETWORK_LOGOS: Record<NetworkCode, string> = {
  MTN: '/assets/vtu/mtn.png',
  AIRTEL: '/assets/vtu/airtel.png',
  GLO: '/assets/vtu/glo.png',
  '9MOBILE': '/assets/vtu/9mobile.png',
};

const CABLE_LOGOS: Record<CableCode, string> = {
  DSTV: '/assets/vtu/dstv.png',
  GOTV: '/assets/vtu/gotv.png',
  STARTIME: '/assets/vtu/startimes.png',
};

const EXAM_LOGOS: Record<'WAEC' | 'NECO' | 'NABTEB', string> = {
  WAEC: '/assets/vtu/waec.png',
  NECO: '/assets/vtu/neco.png',
  NABTEB: '/assets/vtu/nabteb.png',
};

interface DataPlan {
  id: number;
  dataplan_id: string;
  plan_type: string;
  plan_network: string;
  month_validate: string;
  plan: string;
  priceNaira: number;
  priceKobo: number;
}

interface CablePlan {
  id: number;
  cableplan_id: string;
  cable: string;
  package: string;
  priceNaira: number;
  priceKobo: number;
}

interface DiscoEntry {
  id: number;
  name: string;
}

interface CatalogData {
  ok: boolean;
  hasPin: boolean;
  discos: DiscoEntry[];
  dataPlans: Record<NetworkCode, DataPlan[]>;
  cablePlans: { GOTV: CablePlan[]; DSTV: CablePlan[]; STARTIMES: CablePlan[] };
  examPrices: Record<string, { amount: number; priceKobo: number }>;
  pricingRules?: {
    airtimePercent: number;
    electricityFeeKobo: number;
  };
}

interface OrderRow {
  id: number;
  reference: string;
  type: string;
  category: string;
  amountKobo: number;
  status: string;
  description: string;
  metadataJson: Record<string, unknown> | null;
  createdAt: string;
}

interface CustomerVtuPanelProps {
  walletBalanceKobo: number;
  initialTab?: VtuTab;
  onGoToWallet: () => void;
  onGoToAccount: () => void;
  onBalanceChanged: () => Promise<void>;
}

export const CustomerVtuPanel: React.FC<CustomerVtuPanelProps> = ({
  walletBalanceKobo,
  initialTab = 'data',
  onGoToWallet,
  onGoToAccount,
  onBalanceChanged,
}) => {
  const [subTab, setSubTab] = useState<VtuTab>(initialTab);

  useEffect(() => {
    setSubTab(initialTab);
  }, [initialTab]);
  const [catalog, setCatalog] = useState<CatalogData | null>(null);
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const submitLockRef = useRef(false);
  const [catalogError, setCatalogError] = useState('');
  const [feedback, setFeedbackState] = useState<{
    kind: 'success' | 'warning' | 'error';
    text: string;
    token?: string | null;
    pins?: string | null;
    reference?: string;
  } | null>(null);
  const setFeedback = useCallback((next: {
    kind: 'success' | 'warning' | 'error';
    text: string;
    token?: string | null;
    pins?: string | null;
    reference?: string;
  } | null) => {
    setFeedbackState(next);
    if (next) {
      showToast({
        kind: next.kind,
        text: next.text,
        skipInline: true,
        bellCategory: 'purchase',
        saveToBell: false,
        title:
          next.kind === 'success'
            ? 'Purchase Successful'
            : next.kind === 'warning'
              ? 'Order Processing'
              : 'Purchase Update',
      });
    }
  }, []);

  // Shared PIN
  const [transactionPin, setTransactionPin] = useState('');

  // Data form
  const [dataNetwork, setDataNetwork] = useState<NetworkCode>('MTN');
  const [dataTypeFilter, setDataTypeFilter] = useState('ALL');
  const [dataPlanId, setDataPlanId] = useState('');
  const [dataPhone, setDataPhone] = useState('');

  // Airtime form
  const [airtimeNetwork, setAirtimeNetwork] = useState<NetworkCode>('MTN');
  const [airtimePhone, setAirtimePhone] = useState('');
  const [airtimeAmount, setAirtimeAmount] = useState('500');

  // Cable form
  const [cableProvider, setCableProvider] = useState<CableCode>('GOTV');
  const [cablePlanId, setCablePlanId] = useState('');
  const [smartCardNumber, setSmartCardNumber] = useState('');
  const [cableCustomerName, setCableCustomerName] = useState<string | null>(null);
  const [cableValidating, setCableValidating] = useState(false);

  // Electricity form
  const [discoId, setDiscoId] = useState('1');
  const [meterType, setMeterType] = useState<'PREPAID' | 'POSTPAID'>('PREPAID');
  const [meterNumber, setMeterNumber] = useState('');
  const [electricityAmount, setElectricityAmount] = useState('1000');
  const [meterInfo, setMeterInfo] = useState<{ name: string; address?: string | null } | null>(null);
  const [meterValidating, setMeterValidating] = useState(false);

  // Exam form
  const [examName, setExamName] = useState<'WAEC' | 'NECO' | 'NABTEB'>('WAEC');
  const [examQty, setExamQty] = useState(1);

  const loadCatalog = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setCatalogError('');
    try {
      const res = await apiRequest<CatalogData>(`/api/customer/vtu/catalog${forceRefresh ? '?refresh=1' : ''}`);
      if (!res.ok) throw new Error('Could not load live VTU catalogue.');
      setCatalog(res);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : 'Unable to load VTU catalogue right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; orders: OrderRow[] }>('/api/customer/vtu/history');
      if (res.ok) setOrders(res.orders || []);
    } catch {
      // Keep previous orders visible on transient error
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog(false);
    void loadOrders();
  }, [loadCatalog, loadOrders]);

  const networkDataPlans = useMemo(() => catalog?.dataPlans?.[dataNetwork] || [], [catalog, dataNetwork]);
  const planTypes = useMemo(() => {
    const set = new Set<string>();
    for (const p of networkDataPlans) {
      if (p.plan_type) set.add(p.plan_type);
    }
    return ['ALL', ...Array.from(set)];
  }, [networkDataPlans]);

  const filteredDataPlans = useMemo(
    () => (dataTypeFilter === 'ALL' ? networkDataPlans : networkDataPlans.filter((p) => p.plan_type === dataTypeFilter)),
    [networkDataPlans, dataTypeFilter],
  );

  useEffect(() => {
    if (!filteredDataPlans.some((p) => String(p.id) === dataPlanId)) {
      setDataPlanId(filteredDataPlans[0] ? String(filteredDataPlans[0].id) : '');
    }
  }, [filteredDataPlans, dataPlanId]);

  const selectedDataPlan = filteredDataPlans.find((p) => String(p.id) === dataPlanId) || null;

  const cableBucket = useMemo(() => {
    if (!catalog) return [];
    if (cableProvider === 'GOTV') return catalog.cablePlans.GOTV;
    if (cableProvider === 'DSTV') return catalog.cablePlans.DSTV;
    return catalog.cablePlans.STARTIMES;
  }, [catalog, cableProvider]);

  useEffect(() => {
    if (!cableBucket.some((p) => String(p.id) === cablePlanId)) {
      setCablePlanId(cableBucket[0] ? String(cableBucket[0].id) : '');
    }
  }, [cableBucket, cablePlanId]);

  const selectedCablePlan = cableBucket.find((p) => String(p.id) === cablePlanId) || null;
  const selectedExamPrice = catalog?.examPrices?.[examName] || null;

  const handleValidateIuc = async () => {
    if (!/^\d{6,20}$/.test(smartCardNumber.trim())) {
      setFeedback({ kind: 'error', text: 'Enter a valid smart card / IUC number first.' });
      return;
    }
    setCableValidating(true);
    setCableCustomerName(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; valid: boolean; customerName: string | null; error: string | null }>(
        `/api/customer/vtu/validate-iuc?cablename=${encodeURIComponent(cableProvider)}&smartCardNumber=${encodeURIComponent(smartCardNumber.trim())}`,
      );
      if (res.valid && res.customerName) {
        setCableCustomerName(res.customerName);
      } else {
        setFeedback({ kind: 'error', text: res.error || 'Smart card number could not be verified.' });
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Smart card validation failed.' });
    } finally {
      setCableValidating(false);
    }
  };

  const handleValidateMeter = async () => {
    if (!/^\d{6,20}$/.test(meterNumber.trim())) {
      setFeedback({ kind: 'error', text: 'Enter a valid meter number first.' });
      return;
    }
    setMeterValidating(true);
    setMeterInfo(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ ok: boolean; valid: boolean; customerName: string | null; address: string | null; error: string | null }>(
        `/api/customer/vtu/validate-meter?discoId=${encodeURIComponent(discoId)}&meterNumber=${encodeURIComponent(meterNumber.trim())}&meterType=${encodeURIComponent(meterType)}`,
      );
      if (res.valid && res.customerName) {
        setMeterInfo({ name: res.customerName, address: res.address });
      } else {
        setFeedback({ kind: 'error', text: res.error || 'Meter number could not be verified.' });
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Meter validation failed.' });
    } finally {
      setMeterValidating(false);
    }
  };

  const submitPurchase = async (payload: Record<string, unknown>) => {
    if (submitLockRef.current) return;
    setFeedback(null);
    if (!catalog?.hasPin) {
      setFeedback({ kind: 'error', text: 'Please set your 4-digit Transaction PIN in Account & PIN before making purchases.' });
      return;
    }
    if (!/^\d{4}$/.test(transactionPin.trim())) {
      setFeedback({ kind: 'error', text: 'Enter your 4-digit Transaction PIN to confirm this order.' });
      return;
    }
    submitLockRef.current = true;
    setSubmitting(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        status: string;
        reference?: string;
        message?: string;
        error?: string;
        token?: string | null;
        pins?: string | null;
      }>('/api/customer/vtu/purchase', {
        method: 'POST',
        body: JSON.stringify({
          ...payload,
          transactionPin: transactionPin.trim(),
          idempotencyKey: generateIdempotencyKey('vtu'),
        }),
      });

      setTransactionPin('');
      await Promise.all([onBalanceChanged(), loadOrders()]);

      if (res.status === 'pending') {
        setFeedback({
          kind: 'warning',
          text: res.message || 'Order submitted and is processing with the provider.',
          reference: res.reference,
        });
      } else {
        setFeedback({
          kind: 'success',
          text: res.message || 'Order completed successfully.',
          reference: res.reference,
          token: res.token,
          pins: res.pins,
        });
      }
    } catch (err) {
      await Promise.all([onBalanceChanged(), loadOrders()]);
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Order could not be completed.',
      });
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  const airtimePercent = catalog?.pricingRules?.airtimePercent ?? 0;
  const electricityFeeKobo = catalog?.pricingRules?.electricityFeeKobo ?? 0;

  const activeAmountKobo =
    subTab === 'data'
      ? selectedDataPlan?.priceKobo || 0
      : subTab === 'airtime'
        ? (Number(airtimeAmount) || 0) > 0
          ? Math.max(100, Math.round((Number(airtimeAmount) || 0) * 100 * (1 + airtimePercent / 100)))
          : 0
        : subTab === 'cable'
          ? selectedCablePlan?.priceKobo || 0
          : subTab === 'electricity'
            ? (Number(electricityAmount) || 0) > 0
              ? (Number(electricityAmount) || 0) * 100 + electricityFeeKobo
              : 0
            : subTab === 'exam'
              ? (selectedExamPrice?.priceKobo || 0) * examQty
              : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0D5C2F]">Virtual Purchases</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-[#083D1F] sm:text-3xl">Data, airtime &amp; bill payments</h2>
          <p className="mt-1 text-sm text-slate-600">Instant top-ups funded directly from your SmartVarfy wallet.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onGoToWallet}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D5C2F] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#083D1F]"
          >
            <Wallet className="h-4 w-4" /> Balance: {formatNaira(walletBalanceKobo)}
          </button>
          <button
            type="button"
            onClick={() => {
              void loadCatalog(true);
              void loadOrders();
            }}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
        </div>
      </div>

      {catalog && !catalog.hasPin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <p>Set your 4-digit Transaction PIN in <strong>Account &amp; PIN</strong> before buying airtime, data, or bills.</p>
          </div>
          <button
            type="button"
            onClick={onGoToAccount}
            className="rounded-lg bg-amber-900 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Set PIN
          </button>
        </div>
      )}

      {catalogError && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{catalogError}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {([
          { id: 'data', label: 'Data Bundles', imageSrc: '/assets/services/data.png' },
          { id: 'airtime', label: 'Airtime', imageSrc: '/assets/services/airtime.png' },
          { id: 'cable', label: 'Cable TV', imageSrc: '/assets/services/cable.png' },
          { id: 'electricity', label: 'Electricity', imageSrc: '/assets/services/electricity.png' },
          { id: 'exam', label: 'Exam PINs · Coming Soon', imageSrc: '/assets/services/exam.png' },
          { id: 'history', label: `My Orders (${orders.length})`, imageSrc: '/assets/services/vtu-orders.png' },
        ] as const).map((item) => {
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSubTab(item.id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#083D1F] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded bg-white p-0.5 overflow-hidden">
                <img src={item.imageSrc} alt="" className="h-full w-full object-contain" />
              </span>
              {item.label}
            </button>
          );
        })}
      </div>

      {subTab !== 'history' && subTab !== 'exam' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
            {subTab === 'data' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Network</label>
                  <div className="mt-2 grid grid-cols-4 gap-2.5">
                    {(['MTN', 'GLO', 'AIRTEL', '9MOBILE'] as const).map((net) => {
                      const active = dataNetwork === net;
                      return (
                        <button
                          key={net}
                          type="button"
                          onClick={() => {
                            setDataNetwork(net);
                            setDataTypeFilter('ALL');
                          }}
                          className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all ${
                            active
                              ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={NETWORK_LOGOS[net]}
                            alt={net}
                            className="h-11 w-11 rounded-lg object-cover"
                          />
                          <span className={`text-[11px] font-bold ${active ? 'text-[#083D1F]' : 'text-slate-600'}`}>
                            {net === '9MOBILE' ? '9mobile' : net}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {planTypes.length > 2 && (
                  <div className="flex flex-wrap gap-1.5">
                    {planTypes.map((pt) => (
                      <button
                        key={pt}
                        type="button"
                        onClick={() => setDataTypeFilter(pt)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          dataTypeFilter === pt ? 'bg-[#083D1F] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {pt}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Data plan</label>
                  <select
                    value={dataPlanId}
                    onChange={(e) => setDataPlanId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"
                  >
                    {filteredDataPlans.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.plan} · {p.plan_type} ({p.month_validate}) — {formatNaira(p.priceKobo)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Recipient phone number</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="08012345678"
                    value={dataPhone}
                    onChange={(e) => setDataPhone(e.target.value.replace(/\D/g, ''))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
                  />
                </div>
              </div>
            )}

            {subTab === 'airtime' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Network</label>
                  <div className="mt-2 grid grid-cols-4 gap-2.5">
                    {(['MTN', 'GLO', 'AIRTEL', '9MOBILE'] as const).map((net) => {
                      const active = airtimeNetwork === net;
                      return (
                        <button
                          key={net}
                          type="button"
                          onClick={() => setAirtimeNetwork(net)}
                          className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-all ${
                            active
                              ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={NETWORK_LOGOS[net]}
                            alt={net}
                            className="h-11 w-11 rounded-lg object-cover"
                          />
                          <span className={`text-[11px] font-bold ${active ? 'text-[#083D1F]' : 'text-slate-600'}`}>
                            {net === '9MOBILE' ? '9mobile' : net}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Recipient phone number</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="08012345678"
                    value={airtimePhone}
                    onChange={(e) => setAirtimePhone(e.target.value.replace(/\D/g, ''))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Amount (₦)</label>
                  <input
                    type="number"
                    min={50}
                    max={50000}
                    value={airtimeAmount}
                    onChange={(e) => setAirtimeAmount(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {['100', '200', '500', '1000', '2000', '5000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAirtimeAmount(preset)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        ₦{Number(preset).toLocaleString('en-NG')}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {subTab === 'cable' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Cable provider</label>
                  <div className="mt-2 grid grid-cols-3 gap-3">
                    {([
                      { code: 'DSTV', label: 'DStv' },
                      { code: 'GOTV', label: 'GOtv' },
                      { code: 'STARTIME', label: 'StarTimes' },
                    ] as const).map((item) => {
                      const active = cableProvider === item.code;
                      return (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => {
                            setCableProvider(item.code);
                            setCableCustomerName(null);
                          }}
                          className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 transition-all ${
                            active
                              ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={CABLE_LOGOS[item.code]}
                            alt={item.label}
                            className="h-12 w-12 rounded-lg object-cover"
                          />
                          <span className={`text-xs font-bold ${active ? 'text-[#083D1F]' : 'text-slate-600'}`}>
                            {item.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Package</label>
                  <select
                    value={cablePlanId}
                    onChange={(e) => setCablePlanId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"
                  >
                    {cableBucket.map((p) => (
                      <option key={p.id} value={String(p.id)}>
                        {p.package} — {formatNaira(p.priceKobo)}
                      </option>
                    ))}
                    {cableBucket.length === 0 && <option value="">No packages currently available</option>}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Smart card / IUC number</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter smart card number"
                      value={smartCardNumber}
                      onChange={(e) => {
                        setSmartCardNumber(e.target.value.replace(/\D/g, ''));
                        setCableCustomerName(null);
                      }}
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => void handleValidateIuc()}
                      disabled={cableValidating}
                      className="rounded-xl border border-[#0D5C2F] px-4 text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-60"
                    >
                      {cableValidating ? 'Checking…' : 'Verify'}
                    </button>
                  </div>
                  {cableCustomerName && (
                    <p className="mt-2 text-xs font-semibold text-emerald-700">Verified: {cableCustomerName}</p>
                  )}
                </div>
              </div>
            )}

            {subTab === 'electricity' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Distribution company</label>
                    <select
                      value={discoId}
                      onChange={(e) => {
                        setDiscoId(e.target.value);
                        setMeterInfo(null);
                      }}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"
                    >
                      {(catalog?.discos || []).map((d) => (
                        <option key={d.id} value={String(d.id)}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Meter type</label>
                    <select
                      value={meterType}
                      onChange={(e) => {
                        setMeterType(e.target.value as 'PREPAID' | 'POSTPAID');
                        setMeterInfo(null);
                      }}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"
                    >
                      <option value="PREPAID">Prepaid</option>
                      <option value="POSTPAID">Postpaid</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Meter number</label>
                  <div className="mt-1.5 flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter meter number"
                      value={meterNumber}
                      onChange={(e) => {
                        setMeterNumber(e.target.value.replace(/\D/g, ''));
                        setMeterInfo(null);
                      }}
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => void handleValidateMeter()}
                      disabled={meterValidating}
                      className="rounded-xl border border-[#0D5C2F] px-4 text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-60"
                    >
                      {meterValidating ? 'Checking…' : 'Verify'}
                    </button>
                  </div>
                  {meterInfo && (
                    <p className="mt-2 text-xs font-semibold text-emerald-700">
                      Verified: {meterInfo.name}
                      {meterInfo.address ? ` · ${meterInfo.address}` : ''}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Amount (₦)</label>
                  <input
                    type="number"
                    min={500}
                    max={100000}
                    value={electricityAmount}
                    onChange={(e) => setElectricityAmount(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-sm font-mono"
                  />
                </div>
              </div>
            )}

            {subTab === 'exam' && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
                <h3 className="font-display text-lg font-bold">Result Checker PINs are coming soon</h3>
                <p className="mt-2 text-sm leading-6">WAEC, NECO and NABTEB PIN purchases will be enabled after Megadata4u confirms the official endpoint and response format. This service is not accepting payments yet.</p>
              </div>
            )}
            {subTab === 'exam' && false && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-700">Exam body</label>
                  <div className="mt-2 grid grid-cols-3 gap-3">
                    {(['WAEC', 'NECO', 'NABTEB'] as const).map((name) => {
                      const info = catalog?.examPrices?.[name];
                      const active = examName === name;
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setExamName(name)}
                          className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-center transition-all ${
                            active
                              ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-2 ring-[#0D5C2F]/25'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <img
                            src={EXAM_LOGOS[name]}
                            alt={name}
                            className="h-12 w-12 rounded-lg bg-white object-contain p-0.5"
                          />
                          <p className="text-xs font-bold text-[#083D1F]">{name}</p>
                          <p className="font-mono text-[11px] text-slate-600">
                            {info ? `₦${info.amount.toLocaleString('en-NG')}` : '—'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Quantity (1–5)</label>
                  <select
                    value={examQty}
                    onChange={(e) => setExamQty(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm"
                  >
                    {[1, 2, 3, 4, 5].map((q) => (
                      <option key={q} value={q}>
                        {q} PIN{q > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
            <div className="space-y-4">
              <div className="rounded-xl bg-[#EEF6F1] p-4">
                <p className="text-xs font-medium text-slate-600">Total charge (server-verified)</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#083D1F] tabular-nums">
                  {formatNaira(activeAmountKobo)}
                </p>
                {subTab === 'airtime' && airtimePercent !== 0 && (
                  <p className="mt-1 text-[11px] font-medium text-[#0D5C2F]">
                    {airtimePercent < 0
                      ? `Includes ${Math.abs(airtimePercent)}% airtime discount`
                      : `Includes ${airtimePercent}% service fee`}
                  </p>
                )}
                {subTab === 'electricity' && electricityFeeKobo > 0 && (
                  <p className="mt-1 text-[11px] font-medium text-[#0D5C2F]">
                    Includes {formatNaira(electricityFeeKobo)} service fee
                  </p>
                )}
                <p className="mt-1 text-xs text-slate-500">Wallet balance: {formatNaira(walletBalanceKobo)}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">4-digit Transaction PIN</label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="••••"
                  value={transactionPin}
                  onChange={(e) => setTransactionPin(e.target.value.replace(/\D/g, ''))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-3 text-center font-mono text-lg tracking-[0.4em]"
                />
              </div>
            </div>

            <button
              type="button"
              data-inline-notice="custom"
              disabled={submitting || activeAmountKobo <= 0 || !catalog}
              onClick={() => {
                if (subTab === 'data') {
                  void submitPurchase({
                    serviceType: 'data',
                    network: dataNetwork,
                    phone: dataPhone.trim(),
                    planId: Number(dataPlanId),
                  });
                } else if (subTab === 'airtime') {
                  void submitPurchase({
                    serviceType: 'airtime',
                    network: airtimeNetwork,
                    phone: airtimePhone.trim(),
                    amountNaira: Number(airtimeAmount),
                  });
                } else if (subTab === 'cable') {
                  void submitPurchase({
                    serviceType: 'cable',
                    cablename: cableProvider,
                    planId: Number(cablePlanId),
                    smartCardNumber: smartCardNumber.trim(),
                  });
                } else if (subTab === 'electricity') {
                  void submitPurchase({
                    serviceType: 'electricity',
                    discoId: Number(discoId),
                    meterNumber: meterNumber.trim(),
                    meterType,
                    amountNaira: Number(electricityAmount),
                  });
                } else if (subTab === 'exam') {
                  void submitPurchase({
                    serviceType: 'exam',
                    examName,
                    quantity: examQty,
                  });
                }
              }}
              className="mt-5 w-full rounded-xl bg-[#0D5C2F] px-4 py-3.5 text-sm font-bold text-white hover:bg-[#083D1F] disabled:opacity-50"
            >
              {submitting ? 'Processing order…' : `Pay ${formatNaira(activeAmountKobo)}`}
            </button>

            {feedback && (
              <div
                role={feedback.kind === 'error' ? 'alert' : 'status'}
                aria-live="polite"
                className={`mt-3 rounded-xl border p-3.5 text-xs ${
                  feedback.kind === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : feedback.kind === 'warning'
                      ? 'border-amber-200 bg-amber-50 text-amber-950'
                      : 'border-red-200 bg-red-50 text-red-950'
                }`}
              >
                <div className="flex items-start gap-2">
                  {feedback.kind === 'success' ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                  ) : feedback.kind === 'warning' ? (
                    <Clock3 className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                  ) : (
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-semibold leading-snug">{feedback.text}</p>
                    {feedback.reference && <p className="text-[11px] opacity-80">Reference: {feedback.reference}</p>}
                    {feedback.token && (
                      <p className="mt-1.5 rounded-lg bg-white/90 px-2.5 py-1.5 font-mono text-xs font-bold text-[#083D1F]">
                        Token: {feedback.token}
                      </p>
                    )}
                    {feedback.pins && (
                      <p className="mt-1.5 rounded-lg bg-white/90 px-2.5 py-1.5 font-mono text-xs font-bold text-[#083D1F]">
                        PIN: {feedback.pins}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            <p className="mt-2.5 text-center text-[11px] text-slate-500">
              Failed orders are automatically refunded to your wallet.
            </p>
          </div>
        </div>
      ) : subTab === 'exam' ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
          <h3 className="font-display text-lg font-bold">Result Checker PINs are coming soon</h3>
          <p className="mt-2 text-sm leading-6">WAEC, NECO and NABTEB PIN purchases will be enabled after Megadata4u confirms the official endpoint and response format. No payment can be made for this service yet.</p>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-[#083D1F]">Your VTU orders &amp; refunds</h3>
            <button
              type="button"
              onClick={() => void loadOrders()}
              disabled={ordersLoading}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {ordersLoading ? 'Loading…' : 'Refresh'}
            </button>
          </div>
          {orders.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No VTU orders yet. Buy airtime, data, cable TV, electricity, or exam PINs to see them here.</p>
          ) : (
            <div className="mt-4 space-y-2">
              {orders.map((order) => (
                <div key={order.id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-slate-50 p-3.5 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{order.description}</p>
                    <p className="mt-0.5 text-slate-500">
                      Ref: {order.reference} · {formatDateTime(order.createdAt)}
                    </p>
                    {typeof order.metadataJson?.['token'] === 'string' && (
                      <p className="mt-1 font-mono font-semibold text-[#083D1F]">Token: {order.metadataJson['token']}</p>
                    )}
                    {typeof order.metadataJson?.['pins'] === 'string' && (
                      <p className="mt-1 font-mono font-semibold text-[#083D1F]">PIN: {order.metadataJson['pins']}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className={`font-mono text-sm font-bold ${order.type === 'refund' ? 'text-emerald-700' : 'text-slate-900'}`}>
                      {order.type === 'refund' ? '+' : '-'}{formatNaira(order.amountKobo)}
                    </p>
                    <p className={`mt-0.5 font-semibold uppercase ${
                      order.status === 'completed'
                        ? 'text-emerald-700'
                        : order.status === 'pending'
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}>
                      {order.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
