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

const HEX_RE = /^#[0-9A-Fa-f]{6}$/;
const CACHE_KEY = 'smartvarfy_site_theme_cache_v1';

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

function safeHex(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && HEX_RE.test(raw.trim()) ? raw.trim().toUpperCase() : fallback;
}

export function sanitizeSiteTheme(raw: unknown): SiteTheme {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_SITE_THEME };
  }
  const obj = raw as Record<string, unknown>;
  const presetRaw = typeof obj['presetId'] === 'string' ? obj['presetId'].trim() : 'forest';
  return {
    presetId: /^[a-z0-9_-]{1,32}$/i.test(presetRaw) ? presetRaw : 'custom',
    primary: safeHex(obj['primary'], DEFAULT_SITE_THEME.primary),
    primaryDark: safeHex(obj['primaryDark'], DEFAULT_SITE_THEME.primaryDark),
    primaryHover: safeHex(obj['primaryHover'], DEFAULT_SITE_THEME.primaryHover),
    accent: safeHex(obj['accent'], DEFAULT_SITE_THEME.accent),
    tint: safeHex(obj['tint'], DEFAULT_SITE_THEME.tint),
    pageBg: safeHex(obj['pageBg'], DEFAULT_SITE_THEME.pageBg),
    borderTint: safeHex(obj['borderTint'], DEFAULT_SITE_THEME.borderTint),
    updatedAt: typeof obj['updatedAt'] === 'string' ? obj['updatedAt'] : null,
  };
}

export function isDefaultTheme(theme: SiteTheme): boolean {
  return (
    theme.primary === DEFAULT_SITE_THEME.primary &&
    theme.primaryDark === DEFAULT_SITE_THEME.primaryDark &&
    theme.primaryHover === DEFAULT_SITE_THEME.primaryHover &&
    theme.accent === DEFAULT_SITE_THEME.accent &&
    theme.tint === DEFAULT_SITE_THEME.tint &&
    theme.pageBg === DEFAULT_SITE_THEME.pageBg &&
    theme.borderTint === DEFAULT_SITE_THEME.borderTint
  );
}

export function applySiteTheme(input: SiteTheme, persistCache = false): SiteTheme {
  const theme = sanitizeSiteTheme(input);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--sv-primary', theme.primary);
    root.style.setProperty('--sv-primary-dark', theme.primaryDark);
    root.style.setProperty('--sv-primary-hover', theme.primaryHover);
    root.style.setProperty('--sv-accent', theme.accent);
    root.style.setProperty('--sv-tint', theme.tint);
    root.style.setProperty('--sv-bg', theme.pageBg);
    root.style.setProperty('--sv-border-tint', theme.borderTint);

    if (isDefaultTheme(theme)) {
      root.removeAttribute('data-sv-custom-theme');
    } else {
      root.setAttribute('data-sv-custom-theme', '1');
    }

    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', theme.primaryDark);
  }

  if (persistCache && typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(theme));
    } catch {
      // Ignore storage quota or private-browsing errors
    }
  }

  return theme;
}

export function loadCachedSiteTheme(): SiteTheme | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    return sanitizeSiteTheme(JSON.parse(raw));
  } catch {
    return null;
  }
}

export async function fetchAndApplySiteTheme(): Promise<SiteTheme> {
  try {
    const res = await fetch('/api/theme', { cache: 'no-store' });
    if (!res.ok) return loadCachedSiteTheme() || { ...DEFAULT_SITE_THEME };
    const data = (await res.json()) as { theme?: unknown };
    const theme = sanitizeSiteTheme(data?.theme);
    return applySiteTheme(theme, true);
  } catch {
    return loadCachedSiteTheme() || { ...DEFAULT_SITE_THEME };
  }
}
