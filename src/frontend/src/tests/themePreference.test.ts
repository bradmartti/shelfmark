import { describe, expect, it } from 'vitest';

import {
  ACCENT_FIELD,
  ACCENT_PREFERENCES,
  DEFAULT_ACCENT_PREFERENCE,
  DEFAULT_THEME_PREFERENCE,
  THEME_FIELD,
  THEME_PREFERENCES,
  getThemeBackground,
  getThemeColorScheme,
  normalizeAccentPreference,
  normalizeThemePreference,
  resolveEffectiveTheme,
} from '../utils/themePreference';

describe('theme and accent preferences', () => {
  it('exposes OLED in the theme field and every accent as a select option', () => {
    const themeValues = THEME_FIELD.options.map((option) => option.value);
    expect(themeValues).toEqual(['light', 'dark', 'oled', 'auto']);
    expect(themeValues.toSorted()).toEqual([...THEME_PREFERENCES].toSorted());
    expect(ACCENT_FIELD.options.map((option) => option.value)).toEqual([...ACCENT_PREFERENCES]);
    expect(ACCENT_PREFERENCES).toContain(DEFAULT_ACCENT_PREFERENCE);
    expect(THEME_PREFERENCES).toContain(DEFAULT_THEME_PREFERENCE);
  });

  it('resolves auto from the system color scheme', () => {
    expect(resolveEffectiveTheme('auto', true)).toBe('dark');
    expect(resolveEffectiveTheme('auto', false)).toBe('light');
  });

  it('keeps explicit themes including OLED regardless of the system scheme', () => {
    expect(resolveEffectiveTheme('light', true)).toBe('light');
    expect(resolveEffectiveTheme('dark', false)).toBe('dark');
    expect(resolveEffectiveTheme('oled', false)).toBe('oled');
    expect(resolveEffectiveTheme('oled', true)).toBe('oled');
  });

  it('uses a true-black background and dark color scheme for OLED', () => {
    expect(getThemeBackground('oled')).toBe('#000000');
    expect(getThemeBackground('dark')).toBe('#121212');
    expect(getThemeBackground('light')).toBe('#f8f8f8');
    expect(getThemeColorScheme('light')).toBe('light');
    expect(getThemeColorScheme('dark')).toBe('dark');
    expect(getThemeColorScheme('oled')).toBe('dark');
  });

  it('ignores unknown stored values and falls back to defaults', () => {
    expect(normalizeThemePreference('neon')).toBe(DEFAULT_THEME_PREFERENCE);
    expect(normalizeThemePreference(null)).toBe(DEFAULT_THEME_PREFERENCE);
    expect(normalizeThemePreference('oled')).toBe('oled');
    expect(normalizeAccentPreference('pink')).toBe(DEFAULT_ACCENT_PREFERENCE);
    expect(normalizeAccentPreference(undefined)).toBe(DEFAULT_ACCENT_PREFERENCE);
    expect(normalizeAccentPreference('violet')).toBe('violet');
  });
});
