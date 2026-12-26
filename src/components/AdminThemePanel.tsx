import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Palette, RotateCcw, Save, ShieldCheck, Sparkles } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { showToast } from '../lib/buttonActivity.ts';
import {
  DEFAULT_SITE_THEME,
  applySiteTheme,
  type SiteTheme,
  type SiteThemePreset,
} from '../lib/theme.ts';

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

const COLOR_FIELDS: Array<{
  key: keyof Omit<SiteTheme, 'presetId' | 'updatedAt'>;
  label: string;
  hint: string;
}> = [
  { key: 'primary', label: 'Primary Brand', hint: 'Main buttons, links & highlights' },
  { key: 'primaryDark', label: 'Deep / Sidebar', hint: 'Sidebar, header titles & status bar' },
  { key: 'primaryHover', label: 'Button Hover', hint: 'Pressed & hover state for buttons' },
  { key: 'accent', label: 'Accent Glow', hint: 'Loading indicators & focus rings' },
  { key: 'tint', label: 'Soft Tint', hint: 'Light highlighted cards & badges' },
  { key: 'pageBg', label: 'Page Background', hint: 'Overall app backdrop color' },
  { key: 'borderTint', label: 'Soft Border', hint: 'Tinted outlines & card dividers' },
];

export const AdminThemePanel: React.FC = () => {
  const [presets, setPresets] = useState<SiteThemePreset[]>([]);
  const [draft, setDraft] = useState<SiteTheme>(DEFAULT_SITE_THEME);
  const [savedTheme, setSavedTheme] = useState<SiteTheme>(DEFAULT_SITE_THEME);
  const savedThemeRef = useRef<SiteTheme>(DEFAULT_SITE_THEME);
  savedThemeRef.current = savedTheme;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadTheme = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        ok: boolean;
        theme: SiteTheme;
        presets: SiteThemePreset[];
      }>('/api/admin/theme');
      const current = res.theme || DEFAULT_SITE_THEME;
      setPresets(res.presets || []);
      setDraft(current);
      setSavedTheme(current);
      applySiteTheme(current, true);
    } catch (err) {
      showToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to load theme settings.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTheme();
  }, [loadTheme]);

  // Live preview as admin tweaks colors (only persists on Save)
  useEffect(() => {
    if (!loading) {
      applySiteTheme(draft, false);
    }
  }, [draft, loading]);

  // Revert unsaved preview only when admin navigates away from this panel
  useEffect(() => {
    return () => {
      applySiteTheme(savedThemeRef.current, false);
    };
  }, []);

  const handleSelectPreset = (preset: SiteThemePreset) => {
    setDraft({
      presetId: preset.presetId,
      primary: preset.primary,
      primaryDark: preset.primaryDark,
      primaryHover: preset.primaryHover,
      accent: preset.accent,
      tint: preset.tint,
      pageBg: preset.pageBg,
      borderTint: preset.borderTint,
      updatedAt: draft.updatedAt,
    });
  };

  const handleColorChange = (
    key: keyof Omit<SiteTheme, 'presetId' | 'updatedAt'>,
    value: string,
  ) => {
    const normalized = value.startsWith('#') ? value.toUpperCase() : `#${value.toUpperCase()}`;
    setDraft((prev) => ({
      ...prev,
      presetId: 'custom',
      [key]: normalized.slice(0, 7),
    }));
  };

  const isAllValidHex = COLOR_FIELDS.every((f) => HEX_RE.test(draft[f.key]));

  const handleSave = async () => {
    if (!isAllValidHex) {
      showToast({ kind: 'error', text: 'Please enter valid 6-digit hex colors (like #0F4C81).' });
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; theme: SiteTheme }>('/api/admin/theme', {
        method: 'PUT',
        body: JSON.stringify({
          presetId: draft.presetId,
          primary: draft.primary,
          primaryDark: draft.primaryDark,
          primaryHover: draft.primaryHover,
          accent: draft.accent,
          tint: draft.tint,
          pageBg: draft.pageBg,
          borderTint: draft.borderTint,
        }),
      });
      setSavedTheme(res.theme);
      setDraft(res.theme);
      applySiteTheme(res.theme, true);
      showToast({ kind: 'success', text: 'Website theme saved and applied for all users.' });
    } catch (err) {
      showToast({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Unable to save website theme.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = () => {
    setDraft({ ...DEFAULT_SITE_THEME });
  };

  const handleRevertUnsaved = () => {
    setDraft(savedTheme);
    applySiteTheme(savedTheme, false);
  };

  const hasUnsavedChanges =
    COLOR_FIELDS.some((f) => draft[f.key] !== savedTheme[f.key]) ||
    draft.presetId !== savedTheme.presetId;

  if (loading) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-10 text-center">
        <div className="w-7 h-7 rounded-full border-2 border-[#0D5C2F] border-t-transparent animate-spin mx-auto" />
        <p className="mt-3 text-xs text-slate-500 font-medium">Loading theme settings…</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header card */}
      <div className="rounded-xl bg-white border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#EEF6F1] border border-[#C6E0D0] flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5 text-[#0D5C2F]" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[#083D1F]">
              Website Theme &amp; Brand Colors
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 max-w-xl">
              Preview colors live across the Admin Console, then click <strong>Save Theme for All Users</strong> to update every customer portal, browser tab bar, and deployment immediately.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasUnsavedChanges && (
            <button
              type="button"
              onClick={handleRevertUnsaved}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Discard Changes
            </button>
          )}
          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !isAllValidHex}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D5C2F] hover:bg-[#0A4B26] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? 'Saving…' : 'Save Theme for All Users'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Presets + Custom Pickers */}
        <div className="lg:col-span-2 space-y-6">
          {/* Curated Presets */}
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#083D1F]">Curated Color Presets</h3>
              <span className="text-[11px] font-medium text-slate-500">Click any palette to preview instantly</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {presets.map((preset) => {
                const active = draft.presetId === preset.presetId;
                return (
                  <button
                    key={preset.presetId}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      active
                        ? 'border-[#0D5C2F] bg-[#EEF6F1] ring-1 ring-[#0D5C2F]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-5 h-5 rounded-full border border-black/10"
                          style={{ backgroundColor: preset.primaryDark }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border border-black/10 -ml-2"
                          style={{ backgroundColor: preset.primary }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border border-black/10 -ml-2"
                          style={{ backgroundColor: preset.accent }}
                        />
                        <span
                          className="w-5 h-5 rounded-full border border-black/10 -ml-2"
                          style={{ backgroundColor: preset.tint }}
                        />
                      </div>
                      {active ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0D5C2F]">
                          <Check className="w-3.5 h-3.5" />
                          Selected
                        </span>
                      ) : preset.presetId === 'ocean' ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700">
                          <Sparkles className="w-3 h-3" />
                          Logo Match
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2.5 text-sm font-bold text-slate-900">{preset.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Hex Pickers */}
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div>
              <h3 className="font-display text-sm font-bold text-[#083D1F]">Fine-Tune Custom Colors</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pick any color visually or paste a 6-digit hex code. Semantic status indicators (success, pending, error) stay clearly readable.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {COLOR_FIELDS.map((field) => {
                const value = draft[field.key];
                const valid = HEX_RE.test(value);
                return (
                  <div
                    key={field.key}
                    className={`rounded-lg border p-3 flex items-center gap-3 ${
                      valid ? 'border-slate-200 bg-slate-50/60' : 'border-red-300 bg-red-50/50'
                    }`}
                  >
                    <input
                      type="color"
                      aria-label={field.label}
                      value={valid ? value : DEFAULT_SITE_THEME[field.key]}
                      onChange={(e) => handleColorChange(field.key, e.target.value)}
                      className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer shrink-0 bg-transparent p-0.5"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-800">{field.label}</p>
                      <p className="text-[11px] text-slate-500 truncate">{field.hint}</p>
                      <input
                        type="text"
                        value={value}
                        onChange={(e) => handleColorChange(field.key, e.target.value)}
                        spellCheck={false}
                        maxLength={7}
                        className="mt-1.5 w-24 rounded border border-slate-300 bg-white px-2 py-0.5 font-mono text-xs text-slate-800 uppercase"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Live Brand Preview Card */}
        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 overflow-hidden sticky top-20">
            <div
              className="px-4 py-3.5 text-white flex items-center gap-2.5"
              style={{ backgroundColor: HEX_RE.test(draft.primaryDark) ? draft.primaryDark : '#083D1F' }}
            >
              <img
                src="/brand-icon.png?v=2"
                alt="SmartVarfy"
                className="w-8 h-8 rounded-lg object-contain shrink-0"
              />
              <div>
                <p className="font-display text-sm font-bold leading-tight">SmartVarfy</p>
                <p className="text-[10px] text-white/75 leading-tight">Live Theme Preview</p>
              </div>
            </div>
            <div
              className="p-4 space-y-3"
              style={{ backgroundColor: HEX_RE.test(draft.pageBg) ? draft.pageBg : '#F3F6F4' }}
            >
              <div
                className="rounded-xl p-3.5 border"
                style={{
                  backgroundColor: HEX_RE.test(draft.tint) ? draft.tint : '#EEF6F1',
                  borderColor: HEX_RE.test(draft.borderTint) ? draft.borderTint : '#C6E0D0',
                }}
              >
                <p
                  className="text-[11px] font-semibold"
                  style={{ color: HEX_RE.test(draft.primary) ? draft.primary : '#0D5C2F' }}
                >
                  Wallet Balance
                </p>
                <p
                  className="font-mono text-xl font-bold mt-0.5 tabular-nums"
                  style={{ color: HEX_RE.test(draft.primaryDark) ? draft.primaryDark : '#083D1F' }}
                >
                  ₦12,500.00
                </p>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                  <ShieldCheck
                    className="w-4 h-4 shrink-0"
                    style={{ color: HEX_RE.test(draft.accent) ? draft.accent : '#10B981' }}
                  />
                  NIN Verification &amp; VTU
                </div>
                <button
                  type="button"
                  disabled
                  className="w-full rounded-lg py-2 text-xs font-semibold text-white cursor-default"
                  style={{ backgroundColor: HEX_RE.test(draft.primary) ? draft.primary : '#0D5C2F' }}
                >
                  Primary Action Button
                </button>
                <button
                  type="button"
                  disabled
                  className="w-full rounded-lg py-2 text-xs font-semibold border cursor-default"
                  style={{
                    borderColor: HEX_RE.test(draft.borderTint) ? draft.borderTint : '#C6E0D0',
                    backgroundColor: HEX_RE.test(draft.tint) ? draft.tint : '#EEF6F1',
                    color: HEX_RE.test(draft.primary) ? draft.primary : '#0D5C2F',
                  }}
                >
                  Secondary Surface Button
                </button>
              </div>

              <p className="text-[11px] text-slate-500 text-center">
                {savedTheme.updatedAt
                  ? `Last saved: ${new Date(savedTheme.updatedAt).toLocaleString()}`
                  : 'Currently using the default Forest Green theme.'}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
