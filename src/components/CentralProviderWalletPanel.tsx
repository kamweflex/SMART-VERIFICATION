import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Wallet, AlertCircle } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';

type ProviderBalance = {
  ok: boolean;
  balance?: number | null;
  currency?: string;
  message?: string;
  checkedAt?: string;
  account?: {
    accountBalance?: number;
    walletBalance?: number;
    balanceAvailable?: boolean;
    bonusBalance?: number;
  } | null;
};

function formatProviderMoney(balance: number, currency = 'NGN'): string {
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(balance);
  } catch {
    return `${currency} ${balance.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export const CentralProviderWalletPanel: React.FC = () => {
  const [hubbu, setHubbu] = useState<ProviderBalance | null>(null);
  const [megadata, setMegadata] = useState<ProviderBalance | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [hubbuResult, megadataResult] = await Promise.allSettled([
        apiRequest<ProviderBalance>('/api/admin/hubbu/balance'),
        apiRequest<ProviderBalance>('/api/admin/megadata4u/catalog?refresh=1'),
      ]);

      setHubbu(hubbuResult.status === 'fulfilled' ? hubbuResult.value : {
        ok: false,
        message: hubbuResult.reason instanceof Error ? hubbuResult.reason.message : 'Unable to load Hubbu balance.',
      });

      if (megadataResult.status === 'fulfilled') {
        const data = megadataResult.value;
        const account = data.account;
        const balance = account?.accountBalance ?? account?.walletBalance;
        setMegadata(data.ok && account?.balanceAvailable === true && typeof balance === 'number' && Number.isFinite(balance)
          ? {
              ok: true,
              balance,
              currency: 'NGN',
              message: 'Live balance returned by Megadata4u.',
            }
          : {
              ok: false,
              message: data.ok
                ? 'Megadata4u did not return a verifiable account balance.'
                : data.message || 'Unable to load Megadata4u balance.',
            });
      } else {
        setMegadata({
          ok: false,
          message: megadataResult.reason instanceof Error ? megadataResult.reason.message : 'Unable to load Megadata4u balance.',
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const card = (name: string, data: ProviderBalance | null) => {
    const hasBalance = data?.ok === true && typeof data.balance === 'number' && Number.isFinite(data.balance);
    const status = !data ? 'Loading' : hasBalance ? 'Live balance' : data.ok ? 'Connected · balance unavailable' : 'Unavailable';
    return (
      <div className="rounded-xl border border-emerald-100 bg-white p-4 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-[#083D1F]">{name}</p>
          <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${hasBalance ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
            {status}
          </span>
        </div>
        <p className="mt-3 font-mono text-2xl font-bold tracking-tight text-[#083D1F]">
          {hasBalance ? formatProviderMoney(data.balance!, data.currency || 'NGN') : data ? '—' : '…'}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-500">{data?.message || 'Checking provider account balance…'}</p>
      </div>
    );
  };

  return (
    <section className="rounded-2xl border border-emerald-200 bg-[#F4FAF6] p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Wallet className="h-5 w-5 text-[#0D5C2F]" />
            <h3 className="font-display text-base font-bold text-[#083D1F]">Central Provider Wallet</h3>
            <ShieldCheck className="h-4 w-4 text-[#0D5C2F]" />
          </div>
          <p className="mt-1 text-xs text-slate-600">Admin-only live balances for the two verification and VTU providers.</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading}
          className="inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-[#0D5C2F] disabled:opacity-60">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh balances
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {card('Hubbu · Verification API', hubbu)}
        {card('Megadata4u · VTU API', megadata)}
      </div>
      <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Provider funding is not enabled yet: the current repository has live balance checks but no confirmed deposit/top-up API contract for these providers. No funds will be sent until their official funding endpoints and required payment flow are configured.</p>
      </div>
    </section>
  );
};
