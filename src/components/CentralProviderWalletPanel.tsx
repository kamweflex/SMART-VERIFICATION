import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, Wallet, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { apiRequest, formatNaira } from '../lib/api.ts';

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

interface CentralProviderWalletPanelProps {
  showProviders: boolean;
  walletBalanceKobo: number;
  hideBalance: boolean;
  onToggleHideBalance: () => void;
  onFundWallet: () => void;
  onFundingHistory: () => void;
  onRefreshWallet: () => Promise<void>;
  loadingWallet: boolean;
}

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

export const CentralProviderWalletPanel: React.FC<CentralProviderWalletPanelProps> = ({
  showProviders,
  walletBalanceKobo,
  hideBalance,
  onToggleHideBalance,
  onFundWallet,
  onFundingHistory,
  onRefreshWallet,
  loadingWallet,
}) => {
  const [hubbu, setHubbu] = useState<ProviderBalance | null>(null);
  const [megadata, setMegadata] = useState<ProviderBalance | null>(null);
  const [loadingProviders, setLoadingProviders] = useState(false);

  const refreshProviders = useCallback(async () => {
    if (!showProviders) return;
    setLoadingProviders(true);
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
          ? { ok: true, balance, currency: 'NGN', message: 'Live balance returned by Megadata4u.' }
          : {
              ok: false,
              message: data.ok
                ? 'Megadata4u account responded, but its balance field was not recognized. Check the provider account response/configuration.'
                : data.message || 'Unable to load Megadata4u balance.',
            });
      } else {
        setMegadata({
          ok: false,
          message: megadataResult.reason instanceof Error ? megadataResult.reason.message : 'Unable to load Megadata4u balance.',
        });
      }
    } finally {
      setLoadingProviders(false);
    }
  }, [showProviders]);

  const refreshAll = useCallback(async () => {
    const results = await Promise.allSettled([
      onRefreshWallet(),
      showProviders ? refreshProviders() : Promise.resolve(),
    ]);
    const failures = results.filter((result) => result.status === 'rejected');
    if (failures.length) {
      // The individual dashboard/provider loaders present their own error states.
    }
  }, [onRefreshWallet, refreshProviders, showProviders]);

  useEffect(() => {
    if (showProviders) void refreshProviders();
  }, [showProviders, refreshProviders]);

  const providerCard = (name: string, data: ProviderBalance | null) => {
    const hasBalance = data?.ok === true && typeof data.balance === 'number' && Number.isFinite(data.balance);
    const status = !data ? 'Loading' : hasBalance ? 'Live balance' : 'Unavailable';
    return (
      <div className="min-w-0 rounded-lg border border-white/15 bg-white/10 px-3 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
          <p className="text-[11px] font-semibold text-emerald-50">{name}</p>
          <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${hasBalance ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
            {status}
          </span>
        </div>
        <p className="mt-1.5 font-mono text-lg font-bold leading-tight tabular-nums text-white">
          {hasBalance ? formatProviderMoney(data.balance!, data.currency || 'NGN') : data ? '—' : '…'}
        </p>
        {!hasBalance && data?.message && <p className="mt-1 text-[10px] leading-snug text-emerald-100/80">{data.message}</p>}
      </div>
    );
  };

  const refreshing = loadingWallet || loadingProviders;

  return (
    <section className="overflow-hidden rounded-2xl bg-[#0D5C2F] px-4 py-3.5 text-white shadow-sm sm:px-5 sm:py-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-emerald-100/90">Your SmartVarfy Wallet Balance</p>
            <p className="font-mono text-2xl font-bold leading-tight tracking-tight tabular-nums sm:text-[1.7rem]">
              {hideBalance ? '₦ ••••••' : formatNaira(walletBalanceKobo)}
            </p>
            <p className="mt-0.5 text-[10px] text-emerald-100/75">Your customer funds · separate from provider balances</p>
          </div>
          <button
            type="button"
            onClick={onToggleHideBalance}
            aria-label={hideBalance ? 'Show wallet balance' : 'Hide wallet balance'}
            className="shrink-0 rounded-lg bg-white/10 p-2 text-white hover:bg-white/20"
          >
            {hideBalance ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button type="button" onClick={onFundWallet}
            className="flex-1 whitespace-nowrap rounded-lg bg-white px-3.5 py-2 text-xs font-bold text-[#0D5C2F] transition-colors hover:bg-emerald-50 sm:flex-initial">
            Fund Wallet
          </button>
          <button type="button" onClick={onFundingHistory}
            className="flex-1 whitespace-nowrap rounded-lg bg-white/15 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/25 sm:flex-initial">
            Funding History
          </button>
          <button type="button" onClick={() => void refreshAll()} disabled={refreshing}
            className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60 sm:flex-initial">
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh balances
          </button>
        </div>
      </div>

      {showProviders && (
        <div className="mt-3 border-t border-white/15 pt-3">
          <div className="mb-2 flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-100" />
            <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-100/90">Provider live balances</p>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {providerCard('Hubbu Verification API', hubbu)}
            {providerCard('MEGADATA4U VTU API', megadata)}
          </div>
        </div>
      )}
    </section>
  );
};
