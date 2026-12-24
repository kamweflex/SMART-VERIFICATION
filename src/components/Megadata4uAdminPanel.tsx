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

type Megadata4uStatus = {
  ok: boolean;
  provider: string;
  configured: boolean;
  keyLast4: string | null;
  baseUrl: string;
  baseUrlValid: boolean;
  baseUrlError: string | null;
  authScheme: string;
  environment: string;
  accountEndpointConfigured: boolean;
  purchasesEnabled: boolean;
  modules: Megadata4uModule[];
};

type TestResult = {
  ok: boolean;
  message: string;
  providerHttpStatus?: number;
  needsEndpointDocs?: boolean;
  summary?: Record<string, unknown> | null;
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

export const Megadata4uAdminPanel: React.FC = () => {
  const [status, setStatus] = useState<Megadata4uStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [checkedAt, setCheckedAt] = useState('');

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiRequest<Megadata4uStatus>('/api/admin/megadata4u/status');
      if (!result.ok) throw new Error('Unable to read Megadata4u status.');
      setStatus(result);
      setCheckedAt(new Date().toLocaleString());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Megadata4u configuration.');
      setStatus(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const runConnectionTest = useCallback(async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const result = await apiRequest<TestResult>('/api/admin/megadata4u/test-connection', {
        method: 'POST',
      });
      setTestResult(result);
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test could not be completed.',
      });
    } finally {
      setTesting(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-[#083D1F] p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-200">VTU provider integration</p>
            <h2 className="mt-2 text-2xl font-bold">Megadata4u Services</h2>
            <p className="mt-2 max-w-2xl text-sm text-emerald-100/85">
              VTUGate has been removed. Manage the server-side Megadata4u connection and track service readiness before enabling live purchases.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void loadStatus()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh status
            </button>
            <button
              type="button"
              onClick={() => void runConnectionTest()}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-[#083D1F] hover:bg-emerald-50 disabled:opacity-60"
            >
              <Activity className={`h-4 w-4 ${testing ? 'animate-pulse' : ''}`} /> {testing ? 'Testing…' : 'Test read-only check'}
            </button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-emerald-100/90">
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" /> Server-side secret only</span>
          <span className="inline-flex items-center gap-1.5"><KeyRound className="h-3.5 w-3.5" /> Purchases paused until API docs are confirmed</span>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <KeyRound className="h-4 w-4" /> API token
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            {loading ? 'Checking…' : status?.configured ? `Configured (••••${status.keyLast4 || '****'})` : 'Not set'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {status?.configured ? `Auth scheme: ${status.authScheme}` : 'Add MEGADATA4U_API_KEY in Secrets'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <CheckCircle2 className="h-4 w-4" /> Base URL
          </div>
          <p className="mt-3 break-all text-sm font-semibold text-slate-900">
            {status?.baseUrl || 'https://megadata4u.com'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {status?.baseUrlValid ? 'HTTPS host verified' : status?.baseUrlError || 'Waiting for check'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Activity className="h-4 w-4" /> Read-only endpoint
          </div>
          <p className="mt-3 text-lg font-semibold text-slate-900">
            {status?.accountEndpointConfigured ? 'Path configured' : 'Awaiting docs'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {checkedAt ? `Checked ${checkedAt}` : 'Set MEGADATA4U_ACCOUNT_ENDPOINT'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Database className="h-4 w-4" /> Environment
          </div>
          <p className="mt-3 text-lg font-semibold uppercase text-slate-900">
            {status?.environment || 'sandbox'}
          </p>
          <p className="mt-1 text-xs text-slate-500">Live purchases disabled</p>
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {testResult && (
        <div
          role={testResult.ok ? 'status' : 'alert'}
          className={`rounded-xl border p-4 text-sm ${
            testResult.ok
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          <div className="flex items-start gap-2">
            {testResult.ok ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{testResult.message}</p>
              {testResult.providerHttpStatus !== undefined && (
                <p className="mt-1 text-xs opacity-80">HTTP status: {testResult.providerHttpStatus}</p>
              )}
              {testResult.summary && (
                <pre className="mt-3 max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-emerald-100">
                  {JSON.stringify(testResult.summary, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <h3 className="font-semibold text-[#083D1F]">Required setup to activate Megadata4u</h3>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-slate-700">
          <li>
            Log in at <span className="font-semibold">https://megadata4u.com/</span> and open <span className="font-semibold">Developer&apos;s API</span> to copy your API token and endpoint documentation.
          </li>
          <li>
            Add <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">MEGADATA4U_API_KEY</code> in server-side <span className="font-semibold">Settings → Secrets</span> (never in frontend variables or Git).
          </li>
          <li>
            Optional overrides: <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">MEGADATA4U_API_BASE_URL</code> (defaults to <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">https://megadata4u.com</code>), <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">MEGADATA4U_AUTH_SCHEME</code> (<code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">Token</code> or <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">Bearer</code>), and <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">MEGADATA4U_ACCOUNT_ENDPOINT</code> (relative path for the read-only check).
          </li>
          <li>
            Once the exact request fields, network/plan IDs, and response statuses are confirmed, purchase routes can be wired to settle safely against the SmartVerify wallet ledger.
          </li>
        </ol>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-[#083D1F]">Service modules</h3>
            <p className="mt-1 text-xs text-slate-500">
              All live purchase endpoints remain disabled until verified against Megadata4u&apos;s official Developer&apos;s API documentation.
            </p>
          </div>
          <span className="text-xs text-slate-500">{status?.modules.length ?? 9} modules</span>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(status?.modules ?? []).map((module) => {
            const Icon = moduleIcon(module.key);
            return (
              <article key={module.key} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-[#0D5C2F]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                    <Clock3 className="h-3 w-3" /> Pending docs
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
