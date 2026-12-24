import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  Download,
  FileSearch,
  KeyRound,
  LogOut,
  Menu,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrandMark } from '../components/BrandMark.tsx';
import { StatusText } from '../components/StatusText.tsx';
import { Megadata4uAdminPanel } from '../components/Megadata4uAdminPanel.tsx';
import { apiRequest, downloadAuthenticatedFile, formatDateTime, formatNaira } from '../lib/api.ts';
import type {
  ApiConfigSummary,
  ApiRequestLogRow,
  AuditLogRow,
  CustomerSummaryRow,
  EndpointMappingEntry,
  PaymentTransactionItem,
  UserProfile,
  VerificationHistoryItem,
  VerificationServiceItem,
  WalletTransactionItem,
} from '../lib/types.ts';

const MAPPABLE_OPERATIONS: Array<{ key: string; label: string; hint: string }> = [
  { key: 'hubbu.balance', label: 'Hubbu Wallet Balance (GET)', hint: 'e.g. /balance' },
  { key: 'nin.verify', label: 'NIN Verification', hint: 'e.g. /nin/verify' },
  { key: 'nin.validation', label: 'NIN Validation', hint: 'e.g. /nin/validation' },
  { key: 'nin.info_match', label: 'NIN Information Match', hint: 'e.g. /nin/match' },
  { key: 'nin.modification', label: 'NIN Modification Request', hint: 'e.g. /nin/modification' },
  { key: 'nin.personalisation', label: 'NIN Personalisation', hint: 'e.g. /nin/personalisation' },
  { key: 'ipe.clearance', label: 'IPE Clearance', hint: 'e.g. /ipe/clearance' },
  { key: 'bvn.verify', label: 'BVN Verification', hint: 'e.g. /bvn/verify' },
  { key: 'bvn.retrieval', label: 'BVN Retrieval', hint: 'e.g. /bvn/retrieval' },
  { key: 'bvn.info_match', label: 'BVN Information Match', hint: 'e.g. /bvn/match' },
  { key: 'bvn.modification', label: 'BVN Modification Request', hint: 'e.g. /bvn/modification' },
  { key: 'cac.verify', label: 'CAC Business Verification', hint: 'e.g. /cac/verify' },
  { key: 'slips.download', label: 'Slips Download (GET)', hint: 'e.g. /slips/download' },
];

type AdminTab = 'overview' | 'customers' | 'verifications' | 'pricing' | 'api' | 'finance' | 'logs' | 'megadata4u';

interface AdminConsoleProps {
  user: UserProfile;
  onRefreshPublicServices: () => Promise<void>;
  onSwitchToCustomer: () => void;
  onLogout: () => Promise<void>;
  registerBackHandler?: (fn: (() => boolean) | null) => void;
}

export const AdminConsole: React.FC<AdminConsoleProps> = ({
  user,
  onRefreshPublicServices,
  onSwitchToCustomer,
  onLogout,
  registerBackHandler,
}) => {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [tabHistory, setTabHistory] = useState<AdminTab[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);

  const navigateTab = useCallback((next: AdminTab) => {
    setTab((prev) => {
      if (prev === next) return prev;
      setTabHistory((hist) => [...hist.slice(-15), prev]);
      return next;
    });
  }, []);

  const [overview, setOverview] = useState({
    totalCustomers: 0,
    activeCustomers: 0,
    suspendedCustomers: 0,
    totalVerifications: 0,
    succeeded: 0,
    failed: 0,
    pending: 0,
    revenueKobo: 0,
    totalFundedKobo: 0,
    totalWalletLiabilityKobo: 0,
    providerEnvironment: 'mock',
    providerName: 'Unconfigured Provider',
  });
  const [dailySeries, setDailySeries] = useState<Array<{ day: string; total: number; succeeded: number; revenue_kobo: number }>>([]);

  const [customers, setCustomers] = useState<CustomerSummaryRow[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerRoleFilter, setCustomerRoleFilter] = useState<'all' | 'customer' | 'admin'>('all');
  const [selectedCustomerTx, setSelectedCustomerTx] = useState<{ email: string; items: WalletTransactionItem[] } | null>(null);
  const [editingBalanceTarget, setEditingBalanceTarget] = useState<CustomerSummaryRow | null>(null);
  const [balanceForm, setBalanceForm] = useState<{ mode: 'credit' | 'debit' | 'set'; amountNaira: string; reason: string }>({
    mode: 'credit',
    amountNaira: '',
    reason: '',
  });
  const [savingBalance, setSavingBalance] = useState(false);

  const [verifications, setVerifications] = useState<VerificationHistoryItem[]>([]);
  const [verSearch, setVerSearch] = useState('');
  const [verCategory, setVerCategory] = useState('ALL');
  const [verStatus, setVerStatus] = useState('all');

  const [services, setServices] = useState<VerificationServiceItem[]>([]);
  const [apiConfig, setApiConfig] = useState<ApiConfigSummary | null>(null);
  const [apiStats, setApiStats] = useState({ totalCalls: 0, errorCalls: 0 });
  const [hubbuBalance, setHubbuBalance] = useState<{
    ok: boolean;
    balance: number | null;
    currency: string;
    message: string;
    httpStatus: number | null;
    checkedAt: string;
  } | null>(null);
  const [checkingBalance, setCheckingBalance] = useState(false);
  const [apiForm, setApiForm] = useState({
    providerName: 'Hubbu',
    baseUrl: '',
    environment: 'mock' as 'mock' | 'sandbox' | 'live',
    apiSecretKey: '',
    paystackSecretKey: '',
    authHeaderType: 'bearer' as 'bearer' | 'x-api-key' | 'api-key' | 'custom',
    authHeaderName: 'Authorization',
    endpointMappings: {} as Record<string, EndpointMappingEntry>,
    timeoutMs: 15000,
    maxRetries: 1,
    paymentGatewayProvider: 'paystack' as const,
    isEnabled: true,
  });

  const [financeTx, setFinanceTx] = useState<WalletTransactionItem[]>([]);
  const [financePayments, setFinancePayments] = useState<PaymentTransactionItem[]>([]);
  const [refundForm, setRefundForm] = useState({ verificationReference: '', reason: '' });

  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [apiLogs, setApiLogs] = useState<ApiRequestLogRow[]>([]);

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiRequest<{ overview: typeof overview; dailySeries: typeof dailySeries }>('/api/admin/overview');
      setOverview(data.overview);
      setDailySeries(data.dailySeries);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load overview.' });
    }
  }, []);

  const loadCustomers = useCallback(async (q = '', role: 'all' | 'customer' | 'admin' = 'all') => {
    try {
      const data = await apiRequest<{ customers: CustomerSummaryRow[] }>(
        `/api/admin/customers?q=${encodeURIComponent(q)}&role=${encodeURIComponent(role)}`,
      );
      setCustomers(data.customers);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load accounts.' });
    }
  }, []);

  const loadVerifications = useCallback(async () => {
    try {
      const params = new URLSearchParams({ q: verSearch, category: verCategory, status: verStatus });
      const data = await apiRequest<{ verifications: VerificationHistoryItem[] }>(`/api/admin/verifications?${params}`);
      setVerifications(data.verifications);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load verifications.' });
    }
  }, [verSearch, verCategory, verStatus]);

  const loadServices = useCallback(async () => {
    try {
      const data = await apiRequest<{ services: VerificationServiceItem[] }>('/api/admin/services');
      setServices(data.services);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load services.' });
    }
  }, []);

  const loadHubbuBalance = useCallback(async () => {
    setCheckingBalance(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        balance: number | null;
        currency: string;
        message: string;
        httpStatus: number | null;
        checkedAt: string;
      }>('/api/admin/hubbu/balance');
      setHubbuBalance(res);
    } catch (err) {
      setHubbuBalance({
        ok: false,
        balance: null,
        currency: 'NGN',
        message: err instanceof Error ? err.message : 'Unable to check Hubbu balance.',
        httpStatus: null,
        checkedAt: new Date().toISOString(),
      });
    } finally {
      setCheckingBalance(false);
    }
  }, []);

  const loadApiConfig = useCallback(async () => {
    try {
      const data = await apiRequest<{ config: ApiConfigSummary; stats: { totalCalls: number; errorCalls: number } }>('/api/admin/api-config');
      setApiConfig(data.config);
      setApiStats(data.stats);
      setApiForm({
        providerName: data.config.providerName || 'Hubbu',
        baseUrl: data.config.baseUrl,
        environment: data.config.configuredEnvironment,
        apiSecretKey: '',
        paystackSecretKey: '',
        authHeaderType: data.config.authHeaderType || 'bearer',
        authHeaderName: data.config.authHeaderName || 'Authorization',
        endpointMappings: data.config.endpointMappings || {},
        timeoutMs: data.config.timeoutMs,
        maxRetries: data.config.maxRetries,
        paymentGatewayProvider: 'paystack',
        isEnabled: data.config.isEnabled,
      });
      if (data.config.environment !== 'mock' && data.config.hasApiKey) {
        loadHubbuBalance();
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load API config.' });
    }
  }, [loadHubbuBalance]);

  const loadFinance = useCallback(async () => {
    try {
      const data = await apiRequest<{ transactions: WalletTransactionItem[]; payments: PaymentTransactionItem[] }>('/api/admin/finance');
      setFinanceTx(data.transactions);
      setFinancePayments(data.payments);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load finance data.' });
    }
  }, []);

  const loadLogs = useCallback(async () => {
    try {
      const data = await apiRequest<{ auditLogs: AuditLogRow[]; apiRequestLogs: ApiRequestLogRow[] }>('/api/admin/logs');
      setAuditLogs(data.auditLogs);
      setApiLogs(data.apiRequestLogs);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load logs.' });
    }
  }, []);

  useEffect(() => {
    if (tab === 'overview') loadOverview();
    if (tab === 'customers') loadCustomers(customerSearch, customerRoleFilter);
    if (tab === 'verifications') loadVerifications();
    if (tab === 'pricing') loadServices();
    if (tab === 'api') loadApiConfig();
    if (tab === 'finance') loadFinance();
    if (tab === 'logs') loadLogs();
  }, [tab, loadOverview, loadCustomers, customerSearch, customerRoleFilter, loadVerifications, loadServices, loadApiConfig, loadFinance, loadLogs]);

  const handleToggleCustomerStatus = async (c: CustomerSummaryRow) => {
    const nextStatus = c.accountStatus === 'active' ? 'suspended' : 'active';
    try {
      await apiRequest(`/api/admin/customers/${c.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ kind: 'success', text: `Customer ${c.email} marked as ${nextStatus}.` });
      await loadCustomers(customerSearch, customerRoleFilter);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Status update failed.' });
    }
  };

  const openBalanceEditor = (c: CustomerSummaryRow) => {
    setEditingBalanceTarget(c);
    setBalanceForm({ mode: 'credit', amountNaira: '', reason: '' });
  };

  const handleSaveBalanceAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBalanceTarget) return;
    const amt = Number(balanceForm.amountNaira);
    if (!Number.isFinite(amt) || amt < 0) {
      setFeedback({ kind: 'error', text: 'Enter a valid Naira amount.' });
      return;
    }
    setSavingBalance(true);
    try {
      const res = await apiRequest<{ message: string; balanceKobo: number }>(
        `/api/admin/customers/${editingBalanceTarget.id}/wallet-adjust`,
        {
          method: 'POST',
          body: JSON.stringify({
            mode: balanceForm.mode,
            amountNaira: amt,
            reason: balanceForm.reason.trim(),
          }),
        },
      );
      setFeedback({ kind: 'success', text: res.message });
      setEditingBalanceTarget(null);
      await Promise.all([loadCustomers(customerSearch, customerRoleFilter), loadOverview()]);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not update wallet balance.' });
    } finally {
      setSavingBalance(false);
    }
  };

  const handleViewCustomerTx = async (c: CustomerSummaryRow) => {
    try {
      const data = await apiRequest<{ transactions: WalletTransactionItem[] }>(`/api/admin/customers/${c.id}/transactions`);
      setSelectedCustomerTx({ email: c.email, items: data.transactions });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not load transactions.' });
    }
  };

  const handleUpdateService = async (
    svc: VerificationServiceItem,
    patch: { baseCostNaira?: number; priceNaira?: number; isEnabled?: boolean },
  ) => {
    try {
      await apiRequest(`/api/admin/services/${svc.id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setFeedback({ kind: 'success', text: `Updated ${svc.name}.` });
      await Promise.all([loadServices(), onRefreshPublicServices()]);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Could not update service.' });
    }
  };

  const handleSaveApiConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanedMappings: Record<string, EndpointMappingEntry> = {};
      for (const [op, entry] of Object.entries(apiForm.endpointMappings)) {
        const trimmedPath = (entry?.path || '').trim();
        if (trimmedPath) {
          cleanedMappings[op] = {
            path: trimmedPath,
            method: entry.method === 'GET' ? 'GET' : 'POST',
            ...(entry.fieldMap ? { fieldMap: entry.fieldMap } : {}),
          };
        }
      }
      const res = await apiRequest<{ message: string }>('/api/admin/api-config', {
        method: 'PUT',
        body: JSON.stringify({
          ...apiForm,
          endpointMappings: cleanedMappings,
        }),
      });
      setFeedback({ kind: 'success', text: res.message });
      await Promise.all([loadApiConfig(), onRefreshPublicServices()]);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Failed to save API configuration.' });
    }
  };

  const handleRunHealthCheck = async () => {
    try {
      const res = await apiRequest<{ health: { status: string; message: string } }>('/api/admin/api-config/health-check', {
        method: 'POST',
      });
      setFeedback({ kind: 'success', text: `Health check (${res.health.status}): ${res.health.message}` });
      await loadApiConfig();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Health check failed.' });
    }
  };

  const handleRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/finance/refund', {
        method: 'POST',
        body: JSON.stringify(refundForm),
      });
      setRefundForm({ verificationReference: '', reason: '' });
      setFeedback({ kind: 'success', text: 'Refund issued atomically to customer wallet.' });
      await loadFinance();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Refund failed.' });
    }
  };

  const handleBack = useCallback((): boolean => {
    if (mobileNavOpen) {
      setMobileNavOpen(false);
      return true;
    }
    if (editingBalanceTarget) {
      setEditingBalanceTarget(null);
      return true;
    }
    if (selectedCustomerTx) {
      setSelectedCustomerTx(null);
      return true;
    }
    if (tabHistory.length > 0) {
      const prev = tabHistory[tabHistory.length - 1];
      setTabHistory((h) => h.slice(0, -1));
      setTab(prev);
      return true;
    }
    if (tab !== 'overview') {
      setTab('overview');
      return true;
    }
    return false;
  }, [mobileNavOpen, editingBalanceTarget, selectedCustomerTx, tabHistory, tab]);

  useEffect(() => {
    if (!registerBackHandler) return;
    registerBackHandler(handleBack);
    return () => registerBackHandler(null);
  }, [registerBackHandler, handleBack]);

  const handleExportCsv = async () => {
    try {
      await downloadAuthenticatedFile('/api/admin/finance/export.csv', 'smartverify-financial-report.csv');
      setFeedback({ kind: 'success', text: 'Financial CSV report downloaded.' });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Export failed.' });
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'overview', label: 'Overview', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'customers', label: 'Accounts & Balances', icon: <Users className="w-4 h-4" /> },
    { id: 'verifications', label: 'Verifications', icon: <FileSearch className="w-4 h-4" /> },
    { id: 'pricing', label: 'Services & Pricing', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'api', label: 'API Management', icon: <KeyRound className="w-4 h-4" /> },
    { id: 'megadata4u', label: 'Smart Verify Services', icon: <Activity className="w-4 h-4" /> },
    { id: 'finance', label: 'Finance & Reports', icon: <Wallet className="w-4 h-4" /> },
    { id: 'logs', label: 'Audit & API Logs', icon: <Activity className="w-4 h-4" /> },
  ];

  const Sidebar = (
    <div className="flex flex-col h-full bg-[#083D1F] text-white">
      <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
        <BrandMark tone="dark" />
        <button type="button" onClick={() => setMobileNavOpen(false)} className="lg:hidden p-1 text-emerald-200">
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="px-5 py-4 border-b border-white/10">
        <p className="text-xs text-emerald-300 font-medium">{user.admin?.roleName || 'Administrator'}</p>
        <p className="mt-0.5 text-sm font-medium text-white truncate">{user.fullName}</p>
      </div>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => { navigateTab(item.id); setMobileNavOpen(false); }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
              tab === item.id ? 'bg-white/15 text-white' : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={onSwitchToCustomer}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-emerald-100 hover:bg-white/10 mt-3 pt-3 border-t border-white/10 text-left"
        >
          <ShieldCheck className="w-4 h-4 text-emerald-300" />
          <span>Customer View</span>
        </button>
      </nav>
      <div className="p-4 border-t border-white/10">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-lg border border-white/15 text-xs font-medium text-emerald-100 hover:text-white hover:bg-white/10"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3F6F4] flex">
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{Sidebar}</aside>
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-2xl">{Sidebar}</div>
          <button type="button" onClick={() => setMobileNavOpen(false)} className="flex-1 bg-slate-950/60" aria-label="Close menu" />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            {tab !== 'overview' ? (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                className="inline-flex items-center gap-1 px-2.5 py-2 -ml-2 rounded-lg text-xs font-semibold text-[#0D5C2F] hover:bg-[#EEF6F1] min-h-[40px]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back</span>
              </button>
            ) : (
              <button type="button" onClick={() => setMobileNavOpen(true)} className="lg:hidden p-2 -ml-2 text-slate-600" aria-label="Open menu">
                <Menu className="w-5 h-5" />
              </button>
            )}
            <h1 className="font-display text-lg font-bold text-[#083D1F]">
              Admin · {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>
          <span className="text-xs font-mono text-slate-600 whitespace-nowrap">
            Mode: {overview.providerEnvironment.toUpperCase()}
          </span>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {feedback && (
            <div className={`rounded-lg px-4 py-3 text-sm flex items-start justify-between gap-4 border ${feedback.kind === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
              <span>{feedback.text}</span>
              <button type="button" onClick={() => setFeedback(null)}><X className="w-4 h-4" /></button>
            </div>
          )}

          {tab === 'megadata4u' && <Megadata4uAdminPanel />}

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-xl bg-[#083D1F] text-white p-5">
                  <p className="text-xs text-slate-400">Verification Revenue</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{formatNaira(overview.revenueKobo)}</p>
                  <p className="mt-2 text-xs text-slate-400">Verified checks settled</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Registered Customers</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#083D1F] tabular-nums">{overview.totalCustomers}</p>
                  <p className="mt-2 text-xs text-slate-500">{overview.activeCustomers} active · {overview.suspendedCustomers} suspended</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Total Verifications</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-[#083D1F] tabular-nums">{overview.totalVerifications}</p>
                  <p className="mt-2 text-xs text-slate-500">{overview.succeeded} passed · {overview.failed} failed</p>
                </div>
                <div className="rounded-xl bg-white border border-slate-200 p-5">
                  <p className="text-xs text-slate-500">Verified Wallet Funding</p>
                  <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">{formatNaira(overview.totalFundedKobo)}</p>
                  <p className="mt-2 text-xs text-slate-500">Liability: {formatNaira(overview.totalWalletLiabilityKobo)}</p>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-6">
                <h2 className="font-display text-base font-semibold text-[#083D1F]">Daily Verification Activity (Last 14 Days)</h2>
                <div className="h-72 mt-4">
                  {dailySeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-slate-500">
                      Activity chart populates once verification requests are processed.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={dailySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="total" name="Total Requests" stroke="#083D1F" fill="#083D1F" fillOpacity={0.08} />
                        <Area type="monotone" dataKey="succeeded" name="Succeeded" stroke="#059669" fill="#059669" fillOpacity={0.18} />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ACCOUNTS & COIN BALANCES */}
          {tab === 'customers' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search name, email, or phone…"
                    className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 text-xs font-semibold">
                  {([
                    { id: 'all', label: 'All Accounts' },
                    { id: 'customer', label: 'Customers' },
                    { id: 'admin', label: 'Admins' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCustomerRoleFilter(opt.id)}
                      className={`px-3 py-1.5 rounded-md transition-colors ${
                        customerRoleFilter === opt.id ? 'bg-white text-[#083D1F] shadow-sm' : 'text-slate-600 hover:text-[#083D1F]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-3 px-4">Account Holder</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Coin / Wallet Balance</th>
                      <th className="py-3 px-4 text-right">Total Spent</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customers.length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-slate-500">No matching accounts found.</td></tr>
                    ) : customers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">{c.fullName}</p>
                          <p className="text-xs text-slate-500">{c.email}{c.phone ? ` · ${c.phone}` : ''}</p>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-block text-[11px] font-semibold uppercase tracking-wide ${c.accountRole === 'admin' ? 'text-[#0D5C2F]' : 'text-slate-600'}`}>
                            {c.accountRole === 'admin' ? 'Admin' : 'Customer'}
                          </span>
                        </td>
                        <td className="py-3 px-4"><StatusText status={c.accountStatus} /></td>
                        <td className="py-3 px-4 text-right font-mono text-sm font-semibold text-[#083D1F] tabular-nums">
                          {formatNaira(c.balanceKobo)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums">
                          {formatNaira(c.totalSpentKobo)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => openBalanceEditor(c)}
                            className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] text-white text-xs font-semibold"
                          >
                            Edit Balance
                          </button>
                          <button type="button" onClick={() => handleViewCustomerTx(c)} className="text-xs font-medium text-slate-700 hover:underline">
                            History
                          </button>
                          {c.accountRole !== 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleCustomerStatus(c)}
                              className={`text-xs font-medium hover:underline ${c.accountStatus === 'active' ? 'text-red-700' : 'text-emerald-700'}`}
                            >
                              {c.accountStatus === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {editingBalanceTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
                  <form onSubmit={handleSaveBalanceAdjust} className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden">
                    <div className="bg-[#083D1F] px-5 py-4 text-white flex items-center justify-between">
                      <div>
                        <h3 className="font-display text-base font-bold">Edit Wallet Balance</h3>
                        <p className="text-xs text-emerald-200 truncate">{editingBalanceTarget.email}</p>
                      </div>
                      <button type="button" onClick={() => setEditingBalanceTarget(null)} aria-label="Close" className="p-1 text-emerald-100 hover:text-white">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-5 space-y-4">
                      <div className="rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] px-4 py-3 flex items-center justify-between">
                        <span className="text-xs font-medium text-[#083D1F]">Current Balance</span>
                        <span className="font-mono text-lg font-bold text-[#0D5C2F] tabular-nums">
                          {formatNaira(editingBalanceTarget.balanceKobo)}
                        </span>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">Action</label>
                        <div className="grid grid-cols-3 gap-2">
                          {([
                            { id: 'credit', label: 'Add (+)' },
                            { id: 'debit', label: 'Deduct (−)' },
                            { id: 'set', label: 'Set Exact' },
                          ] as const).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => setBalanceForm((p) => ({ ...p, mode: m.id }))}
                              className={`py-2 rounded-lg text-xs font-semibold border transition-colors ${
                                balanceForm.mode === m.id
                                  ? 'bg-[#0D5C2F] text-white border-[#0D5C2F]'
                                  : 'bg-white text-slate-700 border-slate-300 hover:border-[#0D5C2F]'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {balanceForm.mode === 'set' ? 'New Exact Balance (₦)' : 'Amount (₦)'}
                        </label>
                        <input
                          type="number"
                          required
                          min={0}
                          max={50000000}
                          step="0.01"
                          placeholder="e.g. 5000"
                          value={balanceForm.amountNaira}
                          onChange={(e) => setBalanceForm((p) => ({ ...p, amountNaira: e.target.value }))}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#0D5C2F] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Reason (Saved in Audit Log)</label>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={200}
                          placeholder="e.g. Manual bank transfer credit"
                          value={balanceForm.reason}
                          onChange={(e) => setBalanceForm((p) => ({ ...p, reason: e.target.value }))}
                          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0D5C2F] focus:outline-none"
                        />
                      </div>

                      {balanceForm.amountNaira !== '' && Number.isFinite(Number(balanceForm.amountNaira)) && (
                        <p className="text-xs text-slate-600">
                          New balance preview:{' '}
                          <span className="font-mono font-bold text-[#083D1F] tabular-nums">
                            {formatNaira(
                              balanceForm.mode === 'credit'
                                ? editingBalanceTarget.balanceKobo + Math.round(Number(balanceForm.amountNaira) * 100)
                                : balanceForm.mode === 'debit'
                                  ? Math.max(0, editingBalanceTarget.balanceKobo - Math.round(Number(balanceForm.amountNaira) * 100))
                                  : Math.round(Number(balanceForm.amountNaira) * 100),
                            )}
                          </span>
                        </p>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setEditingBalanceTarget(null)}
                          className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={savingBalance}
                          className="px-5 py-2 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] disabled:opacity-60 text-xs font-semibold text-white"
                        >
                          {savingBalance ? 'Saving…' : 'Update Balance'}
                        </button>
                      </div>
                    </div>
                  </form>
                </div>
              )}

              {selectedCustomerTx && (
                <div className="rounded-xl bg-white border border-slate-200 p-5">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display text-sm font-semibold">Transactions · {selectedCustomerTx.email}</h3>
                    <button type="button" onClick={() => setSelectedCustomerTx(null)} className="text-xs text-slate-500 hover:text-slate-900">Close</button>
                  </div>
                  {selectedCustomerTx.items.length === 0 ? (
                    <p className="text-xs text-slate-500">No transactions yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {selectedCustomerTx.items.map((t) => (
                        <div key={t.reference} className="py-2 flex justify-between gap-4">
                          <span>{t.description} <span className="font-mono text-slate-400">({t.reference})</span></span>
                          <span className="font-mono font-semibold tabular-nums">{t.type === 'debit' ? '−' : '+'}{formatNaira(t.amountKobo)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* VERIFICATIONS */}
          {tab === 'verifications' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <input
                  type="text"
                  value={verSearch}
                  onChange={(e) => setVerSearch(e.target.value)}
                  placeholder="Search reference or customer email…"
                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm min-w-[220px]"
                />
                <select value={verCategory} onChange={(e) => setVerCategory(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="ALL">All Categories</option>
                  <option value="NIN">NIN</option>
                  <option value="BVN">BVN</option>
                  <option value="CAC">CAC</option>
                  <option value="MODIFICATION">Modifications</option>
                </select>
                <select value={verStatus} onChange={(e) => setVerStatus(e.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="all">All Statuses</option>
                  <option value="succeeded">Verified</option>
                  <option value="failed">Failed</option>
                  <option value="needs_reconciliation">Needs Status Check</option>
                </select>
                <button type="button" onClick={loadVerifications} className="px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold">
                  Apply
                </button>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-medium">
                      <th className="py-3 px-4">Reference</th>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-4">Service</th>
                      <th className="py-3 px-4">Masked ID</th>
                      <th className="py-3 px-4">Provider Status</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Fee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {verifications.length === 0 ? (
                      <tr><td colSpan={7} className="py-8 text-center text-slate-500">No matching verification requests.</td></tr>
                    ) : verifications.map((v) => (
                      <tr key={v.reference} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono whitespace-nowrap">{v.reference}</td>
                        <td className="py-3 px-4">{v.customerEmail}</td>
                        <td className="py-3 px-4 font-medium text-slate-900">{v.serviceName}</td>
                        <td className="py-3 px-4 font-mono tabular-nums">{v.maskedIdentifier}</td>
                        <td className="py-3 px-4 font-mono text-slate-600">{v.providerStatus || '—'}</td>
                        <td className="py-3 px-4"><StatusText status={v.status} /></td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">{formatNaira(v.amountChargedKobo)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PRICING */}
          {tab === 'pricing' && (
            <div className="space-y-4">
              {services.map((svc) => (
                <ServicePriceEditor key={svc.id} service={svc} onSave={handleUpdateService} />
              ))}
            </div>
          )}

          {/* API MANAGEMENT: Hubbu Verification API + Paystack Payments */}
          {tab === 'api' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form onSubmit={handleSaveApiConfig} className="lg:col-span-8 space-y-6">
                {apiConfig && (apiConfig.paystackKeyNeedsResave || apiConfig.apiKeyNeedsResave || apiConfig.encryptionKeyConfigured === false) && (
                  <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-900 space-y-1.5">
                    <p className="font-bold text-red-950">Action Required: Keep API &amp; Paystack Keys Permanent Across Restarts</p>
                    {apiConfig.encryptionKeyConfigured === false && (
                      <p>
                        <span className="font-mono font-semibold">ENCRYPTION_KEY</span> is not set in <strong>Settings → Secrets</strong>. Without it, encrypted Hubbu and Paystack keys saved here reset every time the server restarts (which stops Paystack deposits from crediting automatically).
                      </p>
                    )}
                    {(apiConfig.paystackKeyNeedsResave || apiConfig.apiKeyNeedsResave) && (
                      <p>
                        After setting a permanent <span className="font-mono font-semibold">ENCRYPTION_KEY</span> (32+ random characters) in Secrets, re-paste{' '}
                        {apiConfig.paystackKeyNeedsResave ? <strong>your Paystack Secret Key</strong> : null}
                        {apiConfig.paystackKeyNeedsResave && apiConfig.apiKeyNeedsResave ? ' and ' : null}
                        {apiConfig.apiKeyNeedsResave ? <strong>your Hubbu API Key</strong> : null} below and click Save (or add <span className="font-mono font-semibold">PAYSTACK_SECRET_KEY</span> / <span className="font-mono font-semibold">API_SECRET_KEY</span> in Secrets).
                      </p>
                    )}
                  </div>
                )}

                {/* 1. Hubbu Verification API */}
                <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
                  <div className="pb-3 border-b border-slate-200">
                    <h2 className="font-display text-lg font-bold text-[#083D1F]">1. Hubbu Verification API</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Enter your single Hubbu API key and endpoint paths once. Every verification service on the website (NIN, BVN, CAC, and Modifications) automatically routes through this connection. Keys are encrypted with AES-256-GCM and never shown again after saving.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Provider</label>
                      <input type="text" readOnly value="Hubbu" className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Environment</label>
                      <select value={apiForm.environment} onChange={(e) => setApiForm((p) => ({ ...p, environment: e.target.value as 'mock' | 'sandbox' | 'live' }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white">
                        <option value="mock">Mock Testing Mode</option>
                        <option value="sandbox">Hubbu Sandbox</option>
                        <option value="live">Hubbu Live Production</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Hubbu API Base URL (HTTPS only)</label>
                    <input type="url" placeholder="https://hubbu.com.ng/api/v1" value={apiForm.baseUrl} onChange={(e) => setApiForm((p) => ({ ...p, baseUrl: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hubbu API Key (Stored: <span className="font-mono">{apiConfig?.apiKeyMasked || 'Not configured'}</span>)
                    </label>
                    <input type="password" placeholder="Paste your Hubbu API key (leave blank to keep saved key)" value={apiForm.apiSecretKey} onChange={(e) => setApiForm((p) => ({ ...p, apiSecretKey: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Authentication Header Format</label>
                      <select
                        value={apiForm.authHeaderType}
                        onChange={(e) =>
                          setApiForm((p) => ({
                            ...p,
                            authHeaderType: e.target.value as 'bearer' | 'x-api-key' | 'api-key' | 'custom',
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                      >
                        <option value="bearer">Authorization: Bearer &lt;key&gt;</option>
                        <option value="x-api-key">X-API-KEY: &lt;key&gt;</option>
                        <option value="api-key">api-key: &lt;key&gt;</option>
                        <option value="custom">Custom Header Name</option>
                      </select>
                    </div>
                    {apiForm.authHeaderType === 'custom' && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Custom Header Name</label>
                        <input
                          type="text"
                          placeholder="e.g. X-Hubbu-Key"
                          value={apiForm.authHeaderName}
                          onChange={(e) => setApiForm((p) => ({ ...p, authHeaderName: e.target.value }))}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200 space-y-3">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-[#083D1F]">Hubbu Service Routing Paths</h3>
                      <p className="mt-0.5 text-xs text-slate-600">
                        Enter the exact relative path for each service from your logged-in Hubbu Developer API dashboard so requests route immediately to the right endpoint.
                      </p>
                    </div>
                    <div className="space-y-2">
                      {MAPPABLE_OPERATIONS.map((op) => {
                        const current = apiForm.endpointMappings[op.key] || { path: '', method: 'POST' as const };
                        const isMapped = Boolean(current.path?.trim().startsWith('/'));
                        return (
                          <div key={op.key} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                            <div className="sm:col-span-4 min-w-0">
                              <p className="text-xs font-medium text-slate-900 truncate flex items-center gap-1.5">
                                <span className={`inline-block h-2 w-2 rounded-full shrink-0 ${isMapped ? 'bg-emerald-600' : 'bg-amber-400'}`} />
                                <span className="truncate">{op.label}</span>
                              </p>
                              <p className="font-mono text-[11px] text-slate-500 pl-3.5">{op.key}{!isMapped ? ' · unmapped' : ''}</p>
                            </div>
                            <div className="sm:col-span-2">
                              <select
                                aria-label={`${op.label} HTTP method`}
                                value={current.method || 'POST'}
                                onChange={(e) =>
                                  setApiForm((p) => ({
                                    ...p,
                                    endpointMappings: {
                                      ...p.endpointMappings,
                                      [op.key]: {
                                        ...current,
                                        method: e.target.value === 'GET' ? 'GET' : 'POST',
                                      },
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-300 px-2 py-1.5 font-mono text-xs bg-white"
                              >
                                <option value="POST">POST</option>
                                <option value="GET">GET</option>
                              </select>
                            </div>
                            <div className="sm:col-span-6">
                              <input
                                type="text"
                                aria-label={`${op.label} endpoint path`}
                                placeholder={op.hint}
                                value={current.path || ''}
                                onChange={(e) =>
                                  setApiForm((p) => ({
                                    ...p,
                                    endpointMappings: {
                                      ...p.endpointMappings,
                                      [op.key]: {
                                        ...current,
                                        method: current.method || 'POST',
                                        path: e.target.value,
                                      },
                                    },
                                  }))
                                }
                                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Request Timeout (ms)</label>
                      <input type="number" min={3000} max={30000} value={apiForm.timeoutMs} onChange={(e) => setApiForm((p) => ({ ...p, timeoutMs: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Safe Retries</label>
                      <input type="number" min={0} max={2} value={apiForm.maxRetries} onChange={(e) => setApiForm((p) => ({ ...p, maxRetries: Number(e.target.value) }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm" />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input type="checkbox" checked={apiForm.isEnabled} onChange={(e) => setApiForm((p) => ({ ...p, isEnabled: e.target.checked }))} />
                    Enable Hubbu verification services for customers
                  </label>
                </div>

                {/* 2. Paystack Payments */}
                <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
                  <div className="pb-3 border-b border-slate-200">
                    <h2 className="font-display text-lg font-bold text-[#083D1F]">2. Paystack Wallet Payments</h2>
                    <p className="mt-1 text-xs text-slate-600">
                      Paystack is the sole payment gateway for funding customer NGN wallets. Paste your Paystack Secret Key (<span className="font-mono">sk_test_...</span> or <span className="font-mono">sk_live_...</span>) to enable real checkout and automatic HMAC-SHA512 webhook verification.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Paystack Secret Key (Stored: <span className="font-mono">{apiConfig?.paystackKeyMasked || 'Not configured'}</span>)
                    </label>
                    <input
                      type="password"
                      placeholder="sk_live_... or sk_test_... (leave blank to keep saved key)"
                      value={apiForm.paystackSecretKey}
                      onChange={(e) => setApiForm((p) => ({ ...p, paystackSecretKey: e.target.value }))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Paystack Webhook URL (Paste in Paystack Dashboard)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        readOnly
                        value={apiConfig?.paystackWebhookUrl || `${window.location.origin}/api/webhooks/payments`}
                        className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const url = apiConfig?.paystackWebhookUrl || `${window.location.origin}/api/webhooks/payments`;
                          navigator.clipboard?.writeText(url);
                          setFeedback({ kind: 'success', text: 'Paystack webhook URL copied.' });
                        }}
                        className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        Copy URL
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] text-xs font-semibold text-white">
                    Save Hubbu &amp; Paystack Settings
                  </button>
                  <button type="button" onClick={handleRunHealthCheck} className="px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50">
                    Run Health Check
                  </button>
                </div>
              </form>

              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold text-[#083D1F]">Hubbu Connection</h3>
                    <button
                      type="button"
                      disabled={checkingBalance}
                      onClick={loadHubbuBalance}
                      className="px-2.5 py-1 rounded-md border border-slate-300 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {checkingBalance ? 'Checking…' : 'Check Balance'}
                    </button>
                  </div>
                  <p className="font-mono font-semibold text-slate-900">{apiConfig?.lastHealthStatus || 'mock_mode'}</p>
                  {hubbuBalance && (
                    <div
                      className={`rounded-lg p-3 border text-xs ${
                        !hubbuBalance.ok
                          ? 'bg-red-50 border-red-200 text-red-900'
                          : hubbuBalance.balance !== null && hubbuBalance.balance < 200
                            ? 'bg-amber-50 border-amber-200 text-amber-950'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      }`}
                    >
                      <p className="font-semibold">
                        Live Hubbu Wallet:{' '}
                        <span className="font-mono">
                          {hubbuBalance.balance !== null
                            ? `${hubbuBalance.currency} ${hubbuBalance.balance.toLocaleString('en-NG', { minimumFractionDigits: 2 })}`
                            : hubbuBalance.ok
                              ? `Connected (HTTP ${hubbuBalance.httpStatus})`
                              : 'Unavailable'}
                        </span>
                      </p>
                      <p className="mt-1 leading-snug opacity-90">{hubbuBalance.message}</p>
                    </div>
                  )}
                  <p className="text-slate-600 leading-relaxed">{apiConfig?.lastHealthMessage}</p>
                  <p className="pt-2 border-t border-slate-100 text-slate-500">
                    Mapped Hubbu paths: <span className="font-mono font-semibold text-slate-900">{Object.values(apiConfig?.endpointMappings || {}).filter((m) => m?.path?.trim()).length} / {MAPPABLE_OPERATIONS.length}</span>
                  </p>
                  <p className="text-slate-500">
                    Total API logs: <span className="font-mono font-semibold">{apiStats.totalCalls}</span> · Errors: <span className="font-mono font-semibold text-red-700">{apiStats.errorCalls}</span>
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-2 text-xs">
                  <h3 className="font-display text-sm font-semibold text-[#083D1F]">Paystack Status</h3>
                  <p className="font-mono font-semibold text-slate-900">
                    {apiConfig?.paystackMode === 'live_configured' ? 'Configured (Live Checkout)' : 'Sandbox Mode (Key Needed)'}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {apiConfig?.paystackMode === 'live_configured'
                      ? 'Customer deposits initialize real Paystack Checkout sessions and verify both via webhook and server-side API check.'
                      : 'Enter your Paystack Secret Key to enable real NGN wallet funding.'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* FINANCE */}
          {tab === 'finance' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 className="font-display text-base font-semibold text-[#083D1F]">Financial Ledger &amp; Refunds</h2>
                <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F]">
                  <Download className="w-3.5 h-3.5" />
                  Export CSV Report
                </button>
              </div>

              <form onSubmit={handleRefund} className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Verification Reference</label>
                  <input type="text" required placeholder="NT-VER-..." value={refundForm.verificationReference} onChange={(e) => setRefundForm((p) => ({ ...p, verificationReference: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs" />
                </div>
                <div className="flex-1 w-full">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Refund Reason</label>
                  <input type="text" required placeholder="e.g. Provider outage adjustment" value={refundForm.reason} onChange={(e) => setRefundForm((p) => ({ ...p, reason: e.target.value }))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#059669] text-white text-xs font-semibold whitespace-nowrap">
                  Issue Refund
                </button>
              </form>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
                  <div className="px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold">Wallet Transactions</div>
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {financeTx.map((tx) => (
                        <tr key={tx.reference}>
                          <td className="py-2.5 px-4">
                            <p className="font-medium text-slate-900">{tx.customerEmail}</p>
                            <p className="font-mono text-[11px] text-slate-500">{tx.reference} · {tx.category}</p>
                          </td>
                          <td className={`py-2.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${tx.type === 'debit' ? 'text-slate-900' : 'text-emerald-700'}`}>
                            {tx.type === 'debit' ? '−' : '+'}{formatNaira(tx.amountKobo)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-xl bg-white border border-slate-200 overflow-x-auto">
                  <div className="px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold">Payment Deposits</div>
                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {financePayments.map((p) => (
                        <tr key={p.reference}>
                          <td className="py-2.5 px-4">
                            <p className="font-medium text-slate-900">{p.customerEmail}</p>
                            <p className="font-mono text-[11px] text-slate-500">{p.reference} · {p.gateway}</p>
                          </td>
                          <td className="py-2.5 px-4"><StatusText status={p.status} /></td>
                          <td className="py-2.5 px-4 text-right font-mono font-semibold tabular-nums">{formatNaira(p.amountKobo)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* AUDIT & API LOGS */}
          {tab === 'logs' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold">Audit Trail</div>
                <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto text-xs">
                  {auditLogs.map((l) => (
                    <div key={l.id} className="px-4 py-3">
                      <div className="flex justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">{l.action}</span>
                        <span className="text-slate-400">{formatDateTime(l.createdAt)}</span>
                      </div>
                      <p className="mt-0.5 text-slate-500">{l.actorRole} · {l.resourceType} {l.resourceId}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 font-display text-sm font-semibold">Redacted API Request Logs</div>
                <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto text-xs">
                  {apiLogs.map((l) => (
                    <div key={l.id} className="px-4 py-3">
                      <div className="flex justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900">{l.httpMethod} {l.endpointPath}</span>
                        <span className="font-mono text-slate-500">{l.httpStatus ?? 'ERR'} · {l.durationMs}ms</span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500 break-all">{l.responseRedacted}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

const ServicePriceEditor: React.FC<{
  service: VerificationServiceItem;
  onSave: (svc: VerificationServiceItem, patch: { baseCostNaira?: number; priceNaira?: number; isEnabled?: boolean }) => Promise<void>;
}> = ({ service, onSave }) => {
  const [baseCost, setBaseCost] = useState(String((service.baseCostKobo || 0) / 100));
  const [price, setPrice] = useState(String(service.priceKobo / 100));
  const [enabled, setEnabled] = useState(service.isEnabled);

  const margin = Number(baseCost) > 0 ? Math.round(((Number(price) - Number(baseCost)) / Number(baseCost)) * 100) : 0;

  return (
    <div className="rounded-xl bg-white border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="max-w-md">
        <p className="text-xs text-slate-500">{service.category} · <span className="font-mono">{service.code}</span></p>
        <h3 className="font-display text-base font-semibold text-[#083D1F]">{service.name}</h3>
        <p className="mt-1 text-xs text-slate-600">{service.description}</p>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Provider Cost (₦)</label>
          <input type="number" min={0} step={10} value={baseCost} onChange={(e) => setBaseCost(e.target.value)} className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs" />
        </div>
        <div>
          <label className="block text-[11px] text-slate-500 mb-1">Customer Price (₦)</label>
          <input type="number" min={0} step={10} value={price} onChange={(e) => setPrice(e.target.value)} className="w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 font-mono text-xs" />
        </div>
        <div className="pb-1.5 text-xs font-mono text-slate-600 w-20">
          {margin}% margin
        </div>
        <label className="flex items-center gap-1.5 pb-1.5 text-xs text-slate-700">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
          Enabled
        </label>
        <button
          type="button"
          onClick={() => onSave(service, { baseCostNaira: Number(baseCost), priceNaira: Number(price), isEnabled: enabled })}
          className="px-4 py-2 rounded-lg bg-[#083D1F] text-white text-xs font-semibold hover:bg-[#0D5C2F]"
        >
          Save
        </button>
      </div>
    </div>
  );
};
