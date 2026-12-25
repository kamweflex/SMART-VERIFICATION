import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  CircleAlert,
  Gauge,
  Image as ImageIcon,
  Loader2,
  Package,
  RefreshCw,
  Sparkles,
  Zap,
} from 'lucide-react';
import { apiRequest, formatDateTime } from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';

type AssetFolder = 'services' | 'slips' | 'vtu';
type FilterScope = 'all' | AssetFolder;
type CompressionPreset = 'balanced' | 'quality' | 'maximum';

interface ImageAssetRow {
  folder: AssetFolder;
  name: string;
  url: string;
  bytes: number;
  width: number;
  height: number;
  format: string;
}

interface BundleChunkRow {
  name: string;
  kind: 'js' | 'css' | 'worker' | 'other';
  bytes: number;
}

interface LastRunSummary {
  ranAt: string;
  scope: string;
  colors: number;
  quality: number;
  processed: number;
  optimizedCount: number;
  alreadyOptimalCount: number;
  failedCount: number;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
}

interface OptimizerReport {
  images: ImageAssetRow[];
  totalImageCount: number;
  totalImageBytes: number;
  folderTotals: Record<AssetFolder, { count: number; bytes: number }>;
  referenceFolder: { fileCount: number; bytes: number };
  bundle: {
    available: boolean;
    totalBytes: number;
    jsBytes: number;
    cssBytes: number;
    chunks: BundleChunkRow[];
  };
  lastRun: LastRunSummary | null;
  optimizationsEnabled: Array<{ label: string; detail: string; active: boolean }>;
}

interface OptimizationFileResult {
  folder: AssetFolder;
  name: string;
  beforeBytes: number;
  afterBytes: number;
  savedBytes: number;
  status: 'optimized' | 'already_optimal' | 'failed';
  error?: string;
}

const PRESETS: Record<CompressionPreset, { label: string; colors: 64 | 128 | 256; quality: number; note: string }> = {
  quality: {
    label: 'High Quality',
    colors: 256,
    quality: 88,
    note: 'Best visual fidelity with lighter metadata',
  },
  balanced: {
    label: 'Balanced',
    colors: 128,
    quality: 82,
    note: 'Recommended crispness with ~65–72% savings',
  },
  maximum: {
    label: 'Smallest Size',
    colors: 64,
    quality: 72,
    note: 'Aggressive reduction for fastest mobile load',
  },
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

function pctSaved(before: number, saved: number): string {
  if (before <= 0 || saved <= 0) return '0%';
  return `${Math.round((saved / before) * 100)}%`;
}

export const SiteOptimizerPanel: React.FC = () => {
  const [report, setReport] = useState<OptimizerReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedbackState] = useState<{ kind: 'success' | 'info' | 'error'; text: string } | null>(null);
  const setFeedback = useCallback((next: { kind: 'success' | 'info' | 'error'; text: string } | null) => {
    setFeedbackState(next);
    if (next) {
      showToast({ kind: next.kind, text: next.text });
    }
  }, []);

  const [scope, setScope] = useState<FilterScope>('all');
  const [preset, setPreset] = useState<CompressionPreset>('balanced');
  const [runningAll, setRunningAll] = useState(false);
  const [runningFile, setRunningFile] = useState<string | null>(null);
  const [cacheBust, setCacheBust] = useState<number>(Date.now());
  const [recentResults, setRecentResults] = useState<Record<string, OptimizationFileResult>>({});

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<OptimizerReport>('/api/admin/optimizer/report');
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load asset report.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleOptimizeAll = async () => {
    const cfg = PRESETS[preset];
    setRunningAll(true);
    setFeedback(null);
    try {
      const data = await apiRequest<{
        results: OptimizationFileResult[];
        summary: LastRunSummary;
        report: OptimizerReport;
      }>('/api/admin/optimizer/optimize', {
        method: 'POST',
        body: JSON.stringify({
          scope,
          colors: cfg.colors,
          quality: cfg.quality,
        }),
      });
      const map: Record<string, OptimizationFileResult> = {};
      for (const r of data.results) {
        map[`${r.folder}/${r.name}`] = r;
      }
      setRecentResults((prev) => ({ ...prev, ...map }));
      setReport(data.report);
      setCacheBust(Date.now());
      if (data.summary.savedBytes > 0) {
        setFeedback({
          kind: 'success',
          text: `Optimized ${data.summary.optimizedCount} of ${data.summary.processed} image(s) — saved ${formatBytes(data.summary.savedBytes)} (${pctSaved(data.summary.beforeBytes, data.summary.savedBytes)} smaller).`,
        });
      } else {
        setFeedback({
          kind: 'info',
          text: `Checked ${data.summary.processed} image(s). All images are already at their smallest size for this preset.`,
        });
      }
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Image optimization failed.',
      });
    } finally {
      setRunningAll(false);
    }
  };

  const handleOptimizeOne = async (img: ImageAssetRow) => {
    const cfg = PRESETS[preset];
    const key = `${img.folder}/${img.name}`;
    setRunningFile(key);
    setFeedback(null);
    try {
      const data = await apiRequest<{
        results: OptimizationFileResult[];
        summary: LastRunSummary;
        report: OptimizerReport;
      }>('/api/admin/optimizer/optimize', {
        method: 'POST',
        body: JSON.stringify({
          scope: img.folder,
          colors: cfg.colors,
          quality: cfg.quality,
          target: { folder: img.folder, name: img.name },
        }),
      });
      const result = data.results[0];
      if (result) {
        setRecentResults((prev) => ({ ...prev, [key]: result }));
        if (result.status === 'optimized') {
          setFeedback({
            kind: 'success',
            text: `${img.name}: ${formatBytes(result.beforeBytes)} → ${formatBytes(result.afterBytes)} (${pctSaved(result.beforeBytes, result.savedBytes)} smaller).`,
          });
        } else if (result.status === 'already_optimal') {
          setFeedback({
            kind: 'info',
            text: `${img.name} is already optimal for the ${cfg.label} preset.`,
          });
        } else {
          setFeedback({
            kind: 'error',
            text: `${img.name} could not be compressed: ${result.error || 'Unknown error.'}`,
          });
        }
      }
      setReport(data.report);
      setCacheBust(Date.now());
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Failed to optimize image.',
      });
    } finally {
      setRunningFile(null);
    }
  };

  const visibleImages = (report?.images || []).filter((img) => scope === 'all' || img.folder === scope);
  const largestChunkBytes = Math.max(1, ...(report?.bundle.chunks.map((c) => c.bytes) || [1]));
  const busy = runningAll || Boolean(runningFile);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#083D1F] flex items-center gap-2">
            <Gauge className="h-5 w-5 text-[#0D5C2F]" />
            Site Speed &amp; Image Optimizer
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Compress portal images in-place without breaking any URLs, and monitor code bundle sizes for faster page loads.
          </p>
        </div>
        <button
          type="button"
          onClick={loadReport}
          disabled={loading || busy}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Scan
        </button>
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-[#083D1F] p-5 text-white">
          <p className="text-xs text-emerald-200">Active Portal Images</p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums">
            {report ? formatBytes(report.totalImageBytes) : '—'}
          </p>
          <p className="mt-1 text-xs text-emerald-200/80">
            {report ? `${report.totalImageCount} files across 3 folders` : 'Scanning…'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Production JS &amp; CSS</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#083D1F] tabular-nums">
            {report ? (report.bundle.available ? formatBytes(report.bundle.totalBytes) : 'No build') : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report?.bundle.available
              ? `${report.bundle.chunks.length} split chunks (JS ${formatBytes(report.bundle.jsBytes)} · CSS ${formatBytes(report.bundle.cssBytes)})`
              : 'Run build to measure'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Excluded Reference Files</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#083D1F] tabular-nums">
            {report ? formatBytes(report.referenceFolder.bytes) : '—'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report ? `${report.referenceFolder.fileCount} files skipped by PWA cache` : 'Checking…'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Last Run Saved</p>
          <p className="mt-2 font-mono text-2xl font-bold text-[#0D5C2F] tabular-nums">
            {report?.lastRun ? formatBytes(report.lastRun.savedBytes) : '0 B'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {report?.lastRun
              ? `${pctSaved(report.lastRun.beforeBytes, report.lastRun.savedBytes)} · ${formatDateTime(report.lastRun.ranAt)}`
              : 'Not run yet this session'}
          </p>
        </div>
      </div>

      {/* Controls Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h3 className="font-display text-sm font-bold text-[#083D1F]">Image Compression Preset</h3>
            <p className="text-xs text-slate-500">{PRESETS[preset].note}</p>
          </div>

          <button
            type="button"
            onClick={handleOptimizeAll}
            disabled={busy || loading || visibleImages.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0D5C2F] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#083D1F] disabled:opacity-50 transition-colors"
          >
            {runningAll ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Optimizing…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Optimize {scope === 'all' ? 'All Images' : `${scope} (${visibleImages.length})`}
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {(Object.keys(PRESETS) as CompressionPreset[]).map((key) => {
            const p = PRESETS[key];
            const active = preset === key;
            return (
              <button
                key={key}
                type="button"
                disabled={busy}
                onClick={() => setPreset(key)}
                className={`rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-1 ring-[#0D5C2F]/20'
                    : 'border-slate-200 bg-slate-50 hover:bg-white'
                }`}
              >
                <p className="text-xs font-bold text-[#083D1F]">{p.label}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{p.colors} colors · {p.quality}% JPEG/WebP</p>
              </button>
            );
          })}
        </div>

        {/* Folder Filter */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
          {([
            { id: 'all', label: `All (${report?.totalImageCount || 0})` },
            { id: 'services', label: `Services (${report?.folderTotals.services.count || 0} · ${formatBytes(report?.folderTotals.services.bytes || 0)})` },
            { id: 'slips', label: `Slips (${report?.folderTotals.slips.count || 0} · ${formatBytes(report?.folderTotals.slips.bytes || 0)})` },
            { id: 'vtu', label: `VTU Logos (${report?.folderTotals.vtu.count || 0} · ${formatBytes(report?.folderTotals.vtu.bytes || 0)})` },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScope(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                scope === item.id
                  ? 'bg-[#083D1F] text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Image Assets Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="font-display text-sm font-bold text-[#083D1F] flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-[#0D5C2F]" />
            Portal Image Assets
          </h3>
          <span className="text-xs text-slate-500">Original files replaced only when smaller</span>
        </div>

        {loading && !report ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Scanning image files…
          </div>
        ) : visibleImages.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">No images found in this folder.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Asset</th>
                  <th className="px-4 py-3">Folder</th>
                  <th className="px-4 py-3">Dimensions</th>
                  <th className="px-4 py-3">Size</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleImages.map((img) => {
                  const key = `${img.folder}/${img.name}`;
                  const recent = recentResults[key];
                  const isWorking = runningFile === key;
                  return (
                    <tr key={key} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white p-1">
                            <img
                              src={`${img.url}?v=${cacheBust}`}
                              alt={img.name}
                              className="h-full w-full object-contain"
                              loading="lazy"
                            />
                          </span>
                          <div>
                            <p className="font-mono text-xs font-semibold text-[#083D1F]">{img.name}</p>
                            <p className="text-[11px] text-slate-400">{img.format}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium capitalize text-slate-600">{img.folder}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {img.width > 0 ? `${img.width}×${img.height}` : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-[#083D1F] tabular-nums">
                        {formatBytes(img.bytes)}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {recent?.status === 'optimized' ? (
                          <span className="font-semibold text-emerald-700">
                            Saved {formatBytes(recent.savedBytes)} ({pctSaved(recent.beforeBytes, recent.savedBytes)})
                          </span>
                        ) : recent?.status === 'already_optimal' ? (
                          <span className="text-slate-500">Optimal</span>
                        ) : recent?.status === 'failed' ? (
                          <span className="font-medium text-red-600">Failed</span>
                        ) : img.bytes > 40 * 1024 ? (
                          <span className="font-medium text-amber-700">Can shrink</span>
                        ) : (
                          <span className="text-slate-500">Lightweight</span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleOptimizeOne(img)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#083D1F] hover:border-[#0D5C2F] hover:bg-[#EEF6F1] disabled:opacity-50"
                        >
                          {isWorking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                          Optimize
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Code Loading & Bundle Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-[#083D1F] flex items-center gap-2">
              <Package className="h-4 w-4 text-[#0D5C2F]" />
              Production Bundle Chunks
            </h3>
            {report?.bundle.available && (
              <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                {formatBytes(report.bundle.totalBytes)} total
              </span>
            )}
          </div>
          {!report?.bundle.available ? (
            <p className="text-xs text-slate-500">Build the app to inspect generated JS and CSS chunks.</p>
          ) : (
            <div className="space-y-3">
              {report.bundle.chunks.map((chunk) => {
                const widthPct = Math.max(4, Math.round((chunk.bytes / largestChunkBytes) * 100));
                return (
                  <div key={chunk.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-mono text-slate-700">{chunk.name}</span>
                      <span className="shrink-0 font-mono font-semibold text-[#083D1F] tabular-nums">
                        {formatBytes(chunk.bytes)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          chunk.kind === 'css'
                            ? 'bg-sky-500'
                            : chunk.kind === 'worker'
                              ? 'bg-amber-500'
                              : 'bg-[#0D5C2F]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#083D1F] flex items-center gap-2">
            <Zap className="h-4 w-4 text-[#0D5C2F]" />
            Active Speed Optimizations
          </h3>
          <div className="space-y-3">
            {(report?.optimizationsEnabled || []).map((item) => (
              <div key={item.label} className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0D5C2F]" />
                <div>
                  <p className="text-xs font-bold text-[#083D1F]">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
