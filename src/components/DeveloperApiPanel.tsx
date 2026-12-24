import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Plus, Trash2 } from 'lucide-react';
import { apiRequest, formatDateTime } from '../lib/api.ts';
import type { CustomerApiKeyRow } from '../lib/types.ts';

export const DeveloperApiPanel: React.FC = () => {
  const [keys, setKeys] = useState<CustomerApiKeyRow[]>([]);
  const [label, setLabel] = useState('');
  const [creating, setCreating] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [lang, setLang] = useState<'curl' | 'node' | 'php'>('curl');

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.com';

  const loadKeys = useCallback(async () => {
    try {
      const data = await apiRequest<{ apiKeys: CustomerApiKeyRow[] }>('/api/customer/api-keys');
      setKeys(data.apiKeys);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load API keys.');
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await apiRequest<{ secretKey: string }>('/api/customer/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: label }),
      });
      setNewSecret(res.secretKey);
      setLabel('');
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create API key.');
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: number) => {
    try {
      await apiRequest(`/api/customer/api-keys/${id}`, { method: 'DELETE' });
      await loadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke API key.');
    }
  };

  const copyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(id);
    setTimeout(() => setCopied(null), 1800);
  };

  const snippets: Record<'curl' | 'node' | 'php', string> = {
    curl: `curl -X POST "${origin}/api/v1/verify" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "serviceCode": "nin_verify",
    "fields": { "nin": "12345678901" },
    "consentAccepted": true,
    "consentPurpose": "Customer KYC Onboarding",
    "idempotencyKey": "req-unique-0001"
  }'`,
    node: `const response = await fetch("${origin}/api/v1/verify", {
  method: "POST",
  headers: {
    "Authorization": "Bearer YOUR_API_KEY",
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    serviceCode: "bvn_verify",
    fields: { bvn: "22123456789" },
    consentAccepted: true,
    consentPurpose: "Customer KYC Onboarding",
    idempotencyKey: crypto.randomUUID()
  })
});
const result = await response.json();`,
    php: `$ch = curl_init("${origin}/api/v1/verify");
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  "Authorization: Bearer YOUR_API_KEY",
  "Content-Type: application/json"
]);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode([
  "serviceCode" => "cac_verify",
  "fields" => ["rcNumber" => "RC1234567"],
  "consentAccepted" => true,
  "consentPurpose" => "Vendor Due Diligence",
  "idempotencyKey" => uniqid("req_", true)
]));
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
$result = json_decode(curl_exec($ch), true);`,
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#0D5C2F] text-white p-6">
        <p className="text-xs font-medium text-emerald-200">Developer REST API · /api/v1</p>
        <h2 className="mt-1 font-display text-2xl font-bold">Integrate NIN, BVN, CAC &amp; Modifications</h2>
        <p className="mt-2 text-sm text-emerald-50/90 max-w-2xl">
          Connect your apps, mobile builds, or partner platforms directly to your SmartVerify wallet. Every request routes through our centralized backend adapter with your upstream provider key kept strictly hidden on the server.
        </p>
        <p className="mt-3 font-mono text-xs text-emerald-200">Base URL: <span className="text-white">{origin}/api/v1</span></p>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-800">{error}</div>
      )}

      {newSecret && (
        <div className="rounded-xl bg-amber-50 border border-amber-300 p-5 space-y-2">
          <p className="text-xs font-semibold text-amber-900">Copy your new API key now — it will not be shown again.</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 rounded-lg bg-white border border-amber-200 px-3 py-2 font-mono text-xs break-all text-slate-900">
              {newSecret}
            </code>
            <button
              type="button"
              onClick={() => copyText(newSecret, 'new-key')}
              className="px-3 py-2 rounded-lg bg-[#0B172A] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied === 'new-key' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied === 'new-key' ? 'Copied' : 'Copy'}
            </button>
          </div>
          <button type="button" onClick={() => setNewSecret(null)} className="text-xs text-amber-800 hover:underline">
            I have saved this key securely
          </button>
        </div>
      )}

      {/* Key Generator */}
      <div className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-emerald-700" />
          <h3 className="font-display text-base font-semibold text-[#0B172A]">Your API Keys</h3>
        </div>
        <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            required
            placeholder="Key label (e.g. Production Backend)"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#059669] focus:outline-none"
          />
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-xs font-semibold text-white whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {creating ? 'Generating…' : 'Generate API Key'}
          </button>
        </form>

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-4">Label</th>
                <th className="py-2.5 px-4">Prefix</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Last Used</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keys.length === 0 ? (
                <tr><td colSpan={5} className="py-6 text-center text-slate-500">No API keys created yet.</td></tr>
              ) : keys.map((k) => (
                <tr key={k.id}>
                  <td className="py-3 px-4 font-medium text-slate-900">{k.name}</td>
                  <td className="py-3 px-4 font-mono text-slate-600">{k.keyPrefix}••••</td>
                  <td className="py-3 px-4">{k.isActive ? <span className="text-emerald-700 font-medium">Active</span> : <span className="text-slate-400">Revoked</span>}</td>
                  <td className="py-3 px-4 text-slate-500">{formatDateTime(k.lastUsedAt)}</td>
                  <td className="py-3 px-4 text-right">
                    {k.isActive && (
                      <button type="button" onClick={() => handleRevoke(k.id)} className="inline-flex items-center gap-1 text-red-700 hover:underline font-medium">
                        <Trash2 className="w-3 h-3" /> Revoke
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Endpoints Table */}
      <div className="rounded-xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-display text-base font-semibold text-[#0B172A]">REST Endpoints</h3>
          <p className="mt-0.5 text-xs text-slate-500">Authenticate using <code className="font-mono">Authorization: Bearer YOUR_API_KEY</code> or <code className="font-mono">X-API-KEY</code>.</p>
        </div>
        <div className="divide-y divide-slate-100 text-xs">
          {[
            { method: 'GET', path: '/api/v1/services', desc: 'List enabled verification services, required input fields, and current NGN prices.' },
            { method: 'GET', path: '/api/v1/wallet/balance', desc: 'Check your live NGN wallet balance before initiating paid requests.' },
            { method: 'POST', path: '/api/v1/verify', desc: 'Execute an authorized NIN, BVN, CAC, Validation, Personalisation, or IPE request with idempotency protection.' },
            { method: 'GET', path: '/api/v1/verifications/:reference', desc: 'Retrieve the masked status, slip download URL, and authorized result summary.' },
            { method: 'GET', path: '/api/v1/verifications/:reference/slip', desc: 'Download the real printable PDF slip (Regular, Standard, Premium, VNIN, or receipt).' },
          ].map((ep) => (
            <div key={ep.path} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="font-mono">
                <span className={`font-semibold mr-2 ${ep.method === 'POST' ? 'text-[#0D5C2F]' : 'text-[#083D1F]'}`}>{ep.method}</span>
                <span className="text-slate-900">{ep.path}</span>
              </div>
              <p className="text-slate-600">{ep.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Code Examples */}
      <div className="rounded-xl bg-[#083D1F] text-white overflow-hidden">
        <div className="px-5 py-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-white/10 rounded-lg">
            {(['curl', 'node', 'php'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-3 py-1 rounded text-xs font-medium ${lang === l ? 'bg-white text-[#083D1F]' : 'text-emerald-100 hover:text-white'}`}
              >
                {l === 'curl' ? 'cURL' : l === 'node' ? 'Node.js' : 'PHP'}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => copyText(snippets[lang], 'snippet')}
            className="inline-flex items-center gap-1.5 text-xs text-emerald-100 hover:text-white"
          >
            {copied === 'snippet' ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
            {copied === 'snippet' ? 'Copied' : 'Copy snippet'}
          </button>
        </div>
        <pre className="p-5 overflow-x-auto font-mono text-xs leading-relaxed text-emerald-100">{snippets[lang]}</pre>
      </div>
    </div>
  );
};
