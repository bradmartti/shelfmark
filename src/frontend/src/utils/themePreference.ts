import type { SelectFieldConfig } from '../types/settings';

export const THEME_PREFERENCE_KEY = 'preferred-theme';
export const ACCENT_PREFERENCE_KEY = 'preferred-accent';

export type ThemePreference = 'auto' | 'light' | 'sepia' | 'dark' | 'oled';
export type EffectiveTheme = 'light' | 'sepia' | 'dark' | 'oled';
export type AccentPreference = 'emerald' | 'sky' | 'violet' | 'rose' | 'teal';

export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'auto';
export const DEFAULT_ACCENT_PREFERENCE: AccentPreference = 'emerald';

export const THEME_PREFERENCES = ['auto', 'light', 'sepia', 'dark', 'oled'] as const;
export const ACCENT_PREFERENCES = ['emerald', 'sky', 'violet', 'rose', 'teal'] as const;

const THEME_BACKGROUNDS: Record<EffectiveTheme, string> = {
  light: '#f8f8f8',
  sepia: '#f4ecd8',
  dark: '#121212',
  oled: '#000000',
};

export const THEME_FIELD: SelectFieldConfig = {
  type: 'SelectField',
  key: '_THEME',
  label: 'Theme',
  description:
    'Choose your color scheme. Sepia is a warm paper-toned light theme; OLED uses true black for pure-black minimalism and lower power draw on OLED screens.',
  value: DEFAULT_THEME_PREFERENCE,
  options: [
    { value: 'light', label: 'Light' },
    { value: 'sepia', label: 'Sepia' },
    { value: 'dark', label: 'Dark' },
    { value: 'oled', label: 'OLED (True Black)' },
    { value: 'auto', label: 'Auto (System)' },
  ],
};

export const ACCENT_FIELD: SelectFieldConfig = {
  type: 'SelectField',
  key: '_ACCENT',
  label: 'Accent color',
  description: 'Highlight color for primary actions, links and selected items.',
  value: DEFAULT_ACCENT_PREFERENCE,
  options: [
    { value: 'emerald', label: 'Emerald (Default)' },
    { value: 'sky', label: 'Sky' },
    { value: 'violet', label: 'Violet' },
    { value: 'rose', label: 'Rose' },
    { value: 'teal', label: 'Teal' },
  ],
};

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function normalizeThemePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : DEFAULT_THEME_PREFERENCE;
}

export function isAccentPreference(value: unknown): value is AccentPreference {
  return typeof value === 'string' && (ACCENT_PREFERENCES as readonly string[]).includes(value);
}

export function normalizeAccentPreference(value: unknown): AccentPreference {
  return isAccentPreference(value) ? value : DEFAULT_ACCENT_PREFERENCE;
}

export function resolveEffectiveTheme(
  preference: ThemePreference,
  prefersDark: boolean,
): EffectiveTheme {
  if (preference === 'auto') {
    return prefersDark ? 'dark' : 'light';
  }
  return preference;
}

export function getThemeBackground(theme: EffectiveTheme): string {
  return THEME_BACKGROUNDS[theme];
}

/** `color-scheme` only accepts light/dark; OLED uses a dark color scheme for form controls. */
export function getThemeColorScheme(theme: EffectiveTheme): 'light' | 'dark' {
  return theme === 'dark' || theme === 'oled' ? 'dark' : 'light';
}

function prefersDarkScheme(): boolean {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return false;
  }
}

function updateThemeColorMeta(theme: EffectiveTheme): void {
  try {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', getThemeBackground(theme));
    }
  } catch {
    // document may be unavailable in non-browser contexts
  }
}

export function getStoredThemePreference(): ThemePreference {
  try {
    return normalizeThemePreference(localStorage.getItem(THEME_PREFERENCE_KEY));
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function getStoredAccentPreference(): AccentPreference {
  try {
    return normalizeAccentPreference(localStorage.getItem(ACCENT_PREFERENCE_KEY));
  } catch {
    return DEFAULT_ACCENT_PREFERENCE;
  }
}

export function applyThemePreference(theme: string): EffectiveTheme {
  const effectiveTheme = resolveEffectiveTheme(
    normalizeThemePreference(theme),
    prefersDarkScheme(),
  );
  document.documentElement.setAttribute('data-theme', effectiveTheme);
  document.documentElement.style.colorScheme = getThemeColorScheme(effectiveTheme);
  updateThemeColorMeta(effectiveTheme);
  return effectiveTheme;
}

export function applyAccentPreference(accent: string): AccentPreference {
  const normalizedAccent = normalizeAccentPreference(accent);
  document.documentElement.setAttribute('data-accent', normalizedAccent);
  return normalizedAccent;
}

export function setThemePreference(theme: string): void {
  const normalizedTheme = normalizeThemePreference(theme);
  try {
    localStorage.setItem(THEME_PREFERENCE_KEY, normalizedTheme);
  } catch {
    // localStorage may be unavailable in private browsing
  }
  applyThemePreference(normalizedTheme);
}

export function setAccentPreference(accent: string): void {
  const normalizedAccent = normalizeAccentPreference(accent);
  try {
    localStorage.setItem(ACCENT_PREFERENCE_KEY, normalizedAccent);
  } catch {
    // localStorage may be unavailable in private browsing
  }
  applyAccentPreference(normalizedAccent);
}
