import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { apiConfigurations } from '../db/schema.ts';

export const SITE_THEME_STORAGE_KEY = '__site_theme__';

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

export const hexColorSchema = z
  .string()
  .trim()
  .regex(HEX_COLOR_RE, 'Use a valid 6-digit hex color like #0D5C2F.')
  .transform((v) => v.toUpperCase());

export interface SiteTheme {
  presetId: string;
  primary: string;
  primaryDark: string;
  primaryHover: string;
  accent: string;
  tint: string;
  pageBg: string;
  borderTint: string;
  updatedAt: string | null;
}

export interface SiteThemePreset extends Omit<SiteTheme, 'updatedAt'> {
  label: string;
  description: string;
}

export const THEME_PRESETS: SiteThemePreset[] = [
  {
    presetId: 'forest',
    label: 'Forest Green',
    description: 'Classic SmartVarfy trust green (default)',
    primary: '#0D5C2F',
    primaryDark: '#083D1F',
    primaryHover: '#0A4B26',
    accent: '#10B981',
    tint: '#EEF6F1',
    pageBg: '#F3F6F4',
    borderTint: '#C6E0D0',
  },
  {
    presetId: 'ocean',
    label: 'Ocean Shield',
    description: 'Matches the new SmartVarfy shield logo',
    primary: '#0F4C81',
    primaryDark: '#0A2E52',
    primaryHover: '#0B3D6B',
    accent: '#10B981',
    tint: '#EFF6FB',
    pageBg: '#F3F7FA',
    borderTint: '#C5DCEF',
  },
  {
    presetId: 'indigo',
    label: 'Royal Indigo',
    description: 'Crisp fintech indigo for modern banking feel',
    primary: '#3730A3',
    primaryDark: '#1E1B4B',
    primaryHover: '#312E81',
    accent: '#6366F1',
    tint: '#EEF2FF',
    pageBg: '#F4F5FB',
    borderTint: '#C7D2FE',
  },
  {
    presetId: 'teal',
    label: 'Deep Teal',
    description: 'Clean identity & verification teal palette',
    primary: '#0F766E',
    primaryDark: '#115E59',
    primaryHover: '#0D655E',
    accent: '#14B8A6',
    tint: '#F0FDFA',
    pageBg: '#F2F7F6',
    borderTint: '#B9E6DF',
  },
  {
    presetId: 'slate',
    label: 'Obsidian Slate',
    description: 'Minimal monochrome executive console',
    primary: '#1E293B',
    primaryDark: '#0F172A',
    primaryHover: '#334155',
    accent: '#0EA5E9',
    tint: '#F1F5F9',
    pageBg: '#F4F6F8',
    borderTint: '#CBD5E1',
  },
  {
    presetId: 'crimson',
    label: 'Burgundy Trust',
    description: 'Bold executive crimson & warm neutral surfaces',
    primary: '#881337',
    primaryDark: '#4C0519',
    primaryHover: '#6F102C',
    accent: '#E11D48',
    tint: '#FFF1F2',
    pageBg: '#F8F4F5',
    borderTint: '#FBCFE8',
  },
  {
    presetId: 'amber',
    label: 'Amber Bronze',
    description: 'Warm bronze & charcoal premium styling',
    primary: '#92400E',
    primaryDark: '#451A03',
    primaryHover: '#78350F',
    accent: '#D97706',
    tint: '#FFFBEB',
    pageBg: '#F8F6F2',
    borderTint: '#FDE68A',
  },
];

export const DEFAULT_SITE_THEME: SiteTheme = {
  presetId: 'forest',
  primary: '#0D5C2F',
  primaryDark: '#083D1F',
  primaryHover: '#0A4B26',
  accent: '#10B981',
  tint: '#EEF6F1',
  pageBg: '#F3F6F4',
  borderTint: '#C6E0D0',
  updatedAt: null,
};

export const siteThemeUpdateSchema = z.object({
  presetId: z
    .string()
    .trim()
    .regex(/^[a-z0-9_-]{1,32}$/i, 'Invalid preset ID.')
    .default('custom'),
  primary: hexColorSchema,
  primaryDark: hexColorSchema,
  primaryHover: hexColorSchema,
  accent: hexColorSchema,
  tint: hexColorSchema,
  pageBg: hexColorSchema,
  borderTint: hexColorSchema,
});

function pickHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && HEX_COLOR_RE.test(raw.trim()) ? raw.trim().toUpperCase() : fallback;
}

export function normalizeSiteTheme(raw: unknown): SiteTheme {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_SITE_THEME };
  }
  const obj = raw as Record<string, unknown>;
  const presetRaw = typeof obj['presetId'] === 'string' ? obj['presetId'].trim() : 'forest';
  const presetId = /^[a-z0-9_-]{1,32}$/i.test(presetRaw) ? presetRaw : 'custom';

  return {
    presetId,
    primary: pickHex(obj['primary'], DEFAULT_SITE_THEME.primary),
    primaryDark: pickHex(obj['primaryDark'], DEFAULT_SITE_THEME.primaryDark),
    primaryHover: pickHex(obj['primaryHover'], DEFAULT_SITE_THEME.primaryHover),
    accent: pickHex(obj['accent'], DEFAULT_SITE_THEME.accent),
    tint: pickHex(obj['tint'], DEFAULT_SITE_THEME.tint),
    pageBg: pickHex(obj['pageBg'], DEFAULT_SITE_THEME.pageBg),
    borderTint: pickHex(obj['borderTint'], DEFAULT_SITE_THEME.borderTint),
    updatedAt: typeof obj['updatedAt'] === 'string' ? obj['updatedAt'] : null,
  };
}

let cachedTheme: { value: SiteTheme; expiresAt: number } | null = null;
const THEME_CACHE_TTL_MS = 30_000;

export function invalidateSiteThemeCache(): void {
  cachedTheme = null;
}

export async function loadSiteTheme(): Promise<SiteTheme> {
  const now = Date.now();
  if (cachedTheme && cachedTheme.expiresAt > now) {
    return cachedTheme.value;
  }
  try {
    const [row] = await db
      .select({ endpointMappingsJson: apiConfigurations.endpointMappingsJson })
      .from(apiConfigurations)
      .orderBy(desc(apiConfigurations.id))
      .limit(1);

    const mappings =
      row?.endpointMappingsJson &&
      typeof row.endpointMappingsJson === 'object' &&
      !Array.isArray(row.endpointMappingsJson)
        ? (row.endpointMappingsJson as Record<string, unknown>)
        : {};
    const theme = normalizeSiteTheme(mappings[SITE_THEME_STORAGE_KEY]);
    cachedTheme = { value: theme, expiresAt: now + THEME_CACHE_TTL_MS };
    return theme;
  } catch {
    return { ...DEFAULT_SITE_THEME };
  }
}

export async function saveSiteTheme(
  input: z.infer<typeof siteThemeUpdateSchema>,
  adminId: number | null,
): Promise<SiteTheme> {
  const nextTheme: SiteTheme = {
    presetId: input.presetId,
    primary: input.primary,
    primaryDark: input.primaryDark,
    primaryHover: input.primaryHover,
    accent: input.accent,
    tint: input.tint,
    pageBg: input.pageBg,
    borderTint: input.borderTint,
    updatedAt: new Date().toISOString(),
  };

  const [existing] = await db
    .select({ id: apiConfigurations.id, endpointMappingsJson: apiConfigurations.endpointMappingsJson })
    .from(apiConfigurations)
    .orderBy(desc(apiConfigurations.id))
    .limit(1);

  if (existing) {
    const currentMappings =
      existing.endpointMappingsJson &&
      typeof existing.endpointMappingsJson === 'object' &&
      !Array.isArray(existing.endpointMappingsJson)
        ? (existing.endpointMappingsJson as Record<string, unknown>)
        : {};
    await db
      .update(apiConfigurations)
      .set({
        endpointMappingsJson: {
          ...currentMappings,
          [SITE_THEME_STORAGE_KEY]: nextTheme,
        },
        updatedByAdminId: adminId ?? undefined,
        updatedAt: new Date(),
      })
      .where(eq(apiConfigurations.id, existing.id));
  } else {
    await db.insert(apiConfigurations).values({
      providerName: 'Hubbu',
      endpointMappingsJson: {
        [SITE_THEME_STORAGE_KEY]: nextTheme,
      },
      updatedByAdminId: adminId ?? undefined,
      updatedAt: new Date(),
    });
  }

  cachedTheme = { value: nextTheme, expiresAt: Date.now() + THEME_CACHE_TTL_MS };
  return nextTheme;
}
