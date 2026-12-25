import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, RefreshCw, Wallet } from 'lucide-react';
import { apiRequest, formatNaira, formatDateTime } from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';

type FundingEntry = {
  id: number;
  provider: 'hubbu' | 'megadata4u';
  entry_type: 'credit' | 'debit';
  amount_kobo: number | string;
  reference: string;
  external_reference: string;
  note: string;
  created_at: string;
};
type Summary = {
  account: { total_credits_kobo: number | string; total_debits_kobo: number | string; balance_kobo: number | string };
  providerAccounts: Array<{ provider: 'hubbu' | 'megadata4u'; balance_kobo: number | string; total_credits_kobo: number | string; total_debits_kobo: number | string }>;
  entries: FundingEntry[];
  reservations: Array<{ provider: 'hubbu' | 'megadata4u'; purchase_reference: string; amount_kobo: number | string; status: 'reserved'; note: string; created_at: string; updated_at: string }>;
  notice: string;
};

export const AdminFundingAccountPanel: React.FC = () => {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [entryType, setEntryType] = useState<'credit' | 'debit'>('credit');
  const [provider, setProvider] = useState<'hubbu' | 'megadata4u'>('megadata4u');
  const [amountNaira, setAmountNaira] = useState('');
  const [externalReference, setExternalReference] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Summary>('/api/admin/provider-funding/summary');
      setSummary(data);
    } catch (err) {
      showToast({ kind: 'error', text: err instanceof Error ? err.message : 'Unable to load admin funding account.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const amount = Number(amountNaira);
    if (!Number.isFinite(amount) || amount <= 0) {
      showToast({ kind: 'error', text: 'Enter a valid amount in Naira.' });
      return;
    }
    if (externalReference.trim().length < 4 || note.trim().length < 4) {
      showToast({ kind: 'error', text: 'Enter the real bank/provider reference and a clear note.' });
      return;
    }
    const confirmed = window.confirm(
      entryType === 'credit'
        ? "Confirm that this deposit has already cleared into the selected provider's actual wallet. This records it; it does not collect money."
        : 'Confirm that this payment has already been completed successfully at the selected provider. This records it; it does not send money.',
    );
    if (!confirmed) return;
    setSaving(true);
    try {
      await apiRequest('/api/admin/provider-funding/entries', {
        method: 'POST',
        body: JSON.stringify({
          entryType,
          provider,
          amountNaira: amount,
          externalReference: externalReference.trim(),
          note: note.trim(),
        }),
      });
      setAmountNaira('');
      setExternalReference('');
      setNote('');
      showToast({ kind: 'success', text: `${provider === 'hubbu' ? 'Hubbu' : 'MEGADATA4U'} funding account ledger updated.` });
      await load();
    } catch (err) {
      showToast({ kind: 'error', text: err instanceof Error ? err.message : 'Could not record the ledger entry.' });
    } finally {
      setSaving(false);
    }
  };

  const balance = Number(summary?.account?.balance_kobo ?? 0);
  const credits = Number(summary?.account?.total_credits_kobo ?? 0);
  const debits = Number(summary?.account?.total_debits_kobo ?? 0);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#083D1F] text-white p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm text-emerald-200">Combined provider funding balances</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold font-mono tabular-nums">{formatNaira(balance)}</h2>
            <p className="mt-2 text-sm text-emerald-100/80">Combined available balance · separate from customer wallets</p>
          </div>
          <div className="rounded-xl bg-white/10 p-3"><Wallet className="w-6 h-6" /></div>
        </div>
        <button type="button" onClick={() => void load()} disabled={loading} className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/10 disabled:opacity-50">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} /> Refresh balance
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {(summary?.providerAccounts || []).map((account) => (
          <div key={account.provider} className="rounded-xl border border-emerald-200 bg-white p-4">
            <p className="text-sm text-slate-500">{account.provider === 'hubbu' ? 'Hubbu' : 'MEGADATA4U'} available balance</p>
            <p className="mt-2 text-2xl font-semibold font-mono text-emerald-800">{formatNaira(Number(account.balance_kobo))}</p>
            <p className="mt-1 text-xs text-slate-500">Deposits {formatNaira(Number(account.total_credits_kobo))} · provider costs {formatNaira(Number(account.total_debits_kobo))}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500"><ArrowDownToLine className="w-4 h-4 text-emerald-700" /> Confirmed deposits recorded</div>
          <p className="mt-2 text-xl font-semibold font-mono text-emerald-800">{formatNaira(credits)}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-sm text-slate-500"><ArrowUpFromLine className="w-4 h-4 text-orange-600" /> Confirmed provider payments recorded</div>
          <p className="mt-2 text-xl font-semibold font-mono text-slate-800">{formatNaira(debits)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <strong>Important:</strong> each provider has its own accounting balance. These are manually recorded balances, not live provider API balances and not proof of money held by SmartVarfy. Only record a deposit after it clears into the selected provider wallet, and a payment after it is confirmed. This screen does not move money or top up providers.
      </div>

      <section className="rounded-xl border border-amber-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between gap-3 border-b border-amber-100 p-4">
          <div>
            <h3 className="font-semibold text-slate-900">Purchases awaiting provider resolution</h3>
            <p className="mt-1 text-xs text-slate-500">Reserved funds remain unavailable until a provider outcome is confirmed.</p>
          </div>
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900">{summary?.reservations?.length ?? 0} active</span>
        </div>
        <div className="divide-y divide-slate-100">
          {(summary?.reservations || []).map((reservation) => (
            <div key={reservation.purchase_reference} className="grid grid-cols-1 gap-1 p-4 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-4">
              <div className="min-w-0">
                <p className="font-medium text-slate-800">{reservation.provider === 'hubbu' ? 'Hubbu' : 'MEGADATA4U'} · {reservation.purchase_reference}</p>
                <p className="mt-1 text-xs text-slate-500">{reservation.note} · {formatDateTime(reservation.created_at)}</p>
              </div>
              <p className="font-mono font-semibold text-amber-800">{formatNaira(Number(reservation.amount_kobo))}</p>
            </div>
          ))}
          {(!summary?.reservations?.length) && <p className="p-5 text-sm text-slate-500">{loading ? 'Checking pending reservations…' : 'No unresolved provider purchases.'}</p>}
        </div>
      </section>

      <form onSubmit={submit} className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4">
        <div>
          <h3 className="font-semibold text-slate-900">Record a confirmed movement</h3>
          <p className="mt-1 text-sm text-slate-500">Select the provider whose own balance received a deposit or paid a confirmed provider cost.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-sm font-medium text-slate-700">Movement
            <select value={entryType} onChange={(e) => setEntryType(e.target.value as 'credit' | 'debit')} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="credit">Record deposit into selected provider wallet</option>
              <option value="debit">Record confirmed provider cost/payment</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">Provider account
            <select value={provider} onChange={(e) => setProvider(e.target.value as 'hubbu' | 'megadata4u')} className="mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5">
              <option value="hubbu">Hubbu</option>
              <option value="megadata4u">MEGADATA4U</option>
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">Amount (NGN)
            <input type="number" min="1" max="20000000" step="0.01" required value={amountNaira} onChange={(e) => setAmountNaira(e.target.value)} placeholder="e.g. 25000" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
          <label className="block text-sm font-medium text-slate-700">Bank/provider receipt reference
            <input required minLength={4} maxLength={160} value={externalReference} onChange={(e) => setExternalReference(e.target.value)} placeholder="Actual transaction reference" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5" />
          </label>
        </div>
        <label className="block text-sm font-medium text-slate-700">Note
          <input required minLength={4} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What this confirmed movement was for" className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        </label>
        <button type="submit" disabled={saving} className="inline-flex items-center justify-center rounded-lg bg-[#0D5C2F] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#083D1F] disabled:opacity-50">
          {saving ? 'Saving…' : 'Record confirmed movement'}
        </button>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 p-4">
          <h3 className="font-semibold text-slate-900">Recent provider account activity</h3>
          <span className="text-xs text-slate-500">Latest 100</span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr><th className="px-4 py-3">Date</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Provider</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">External reference</th><th className="px-4 py-3">Note</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(summary?.entries || []).map((entry) => (
                <tr key={entry.id} className="align-top">
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600">{formatDateTime(entry.created_at)}</td>
                  <td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${entry.entry_type === 'credit' ? 'bg-emerald-100 text-emerald-800' : 'bg-orange-100 text-orange-800'}`}>{entry.entry_type === 'credit' ? 'Deposit' : 'Provider payment'}</span></td>
                  <td className="px-4 py-3 text-slate-600">{entry.provider || 'Admin account'}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-mono font-semibold">{entry.entry_type === 'credit' ? '+' : '−'}{formatNaira(Number(entry.amount_kobo))}</td>
                  <td className="px-4 py-3 text-slate-600 break-all">{entry.external_reference}</td>
                  <td className="px-4 py-3 text-slate-600 min-w-48">{entry.note}</td>
                </tr>
              ))}
              {(!summary?.entries?.length) && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">{loading ? 'Loading account activity…' : 'No funding activity recorded yet.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
