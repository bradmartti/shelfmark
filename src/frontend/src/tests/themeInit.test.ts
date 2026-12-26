import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import { describe, expect, it } from 'vitest';

const scriptPath = fileURLToPath(new URL('../../public/theme-init.js', import.meta.url));
const themeInitScript = readFileSync(scriptPath, 'utf8');

interface ThemeInitResult {
  attributes: Record<string, string>;
  colorScheme: string;
  accentColorScheme: string;
  preload: boolean;
  metaThemeColor: string | null;
  styleText: string | null;
}

function runThemeInit(options: {
  theme?: string;
  accent?: string;
  prefersDark?: boolean;
}): ThemeInitResult {
  const attributes: Record<string, string> = {};
  const classes = new Set<string>();
  const style: Record<string, string> = {};
  const injectedStyles: Array<{ id?: string; textContent?: string }> = [];
  const meta = { content: null as string | null };

  const values = new Map<string, string>();
  if (options.theme !== undefined) values.set('preferred-theme', options.theme);
  if (options.accent !== undefined) values.set('preferred-accent', options.accent);

  const documentMock = {
    documentElement: {
      setAttribute(name: string, value: string) {
        attributes[name] = value;
      },
      style,
      classList: {
        add(name: string) {
          classes.add(name);
        },
      },
    },
    querySelector() {
      return {
        setAttribute(name: string, value: string) {
          if (name === 'content') meta.content = value;
        },
      };
    },
    createElement() {
      return { id: '', textContent: '' };
    },
    head: {
      appendChild(node: { id?: string; textContent?: string }) {
        injectedStyles.push(node);
      },
    },
  };

  const localStorageMock = {
    getItem(key: string) {
      const value = values.get(key);
      return value === undefined ? null : value;
    },
  };

  vm.runInNewContext(themeInitScript, {
    document: documentMock,
    localStorage: localStorageMock,
    window: {
      matchMedia: () => ({ matches: Boolean(options.prefersDark) }),
    },
  });

  return {
    attributes,
    colorScheme: typeof style.colorScheme === 'string' ? style.colorScheme : '',
    accentColorScheme:
      typeof style.accentColorScheme === 'string' ? style.accentColorScheme : '',
    preload: classes.has('preload'),
    metaThemeColor: meta.content,
    styleText: injectedStyles[0]?.textContent ?? null,
  };
}

describe('theme-init pre-paint script', () => {
  it('applies light theme and default accent for first visits', () => {
    const result = runThemeInit({});
    expect(result.attributes).toEqual({ 'data-theme': 'light', 'data-accent': 'emerald' });
    expect(result.colorScheme).toBe('light');
    expect(result.metaThemeColor).toBe('#f8f8f8');
    expect(result.styleText).toContain('background:#f8f8f8');
    expect(result.preload).toBe(true);
  });

  it('follows the system preference in auto mode', () => {
    const result = runThemeInit({ theme: 'auto', prefersDark: true });
    expect(result.attributes['data-theme']).toBe('dark');
    expect(result.colorScheme).toBe('dark');
    expect(result.metaThemeColor).toBe('#121212');
    expect(result.styleText).toContain('background:#121212');
  });

  it('applies OLED as true black with a dark color scheme even when the system is light', () => {
    const result = runThemeInit({ theme: 'oled', accent: 'violet', prefersDark: false });
    expect(result.attributes).toEqual({ 'data-theme': 'oled', 'data-accent': 'violet' });
    expect(result.colorScheme).toBe('dark');
    expect(result.metaThemeColor).toBe('#000000');
    expect(result.styleText).toContain('background:#000000');
    expect(result.styleText).toContain('color:#f2f2f2');
  });

  it('applies Sepia as a warm light theme even when the system is dark', () => {
    const result = runThemeInit({ theme: 'sepia', accent: 'emerald', prefersDark: true });
    expect(result.attributes).toEqual({ 'data-theme': 'sepia', 'data-accent': 'emerald' });
    expect(result.colorScheme).toBe('light');
    expect(result.metaThemeColor).toBe('#f4ecd8');
    expect(result.styleText).toContain('background:#f4ecd8');
    expect(result.styleText).toContain('color:#43382c');
  });

  it('falls back to safe defaults for unknown stored values', () => {
    const result = runThemeInit({ theme: 'neon', accent: 'pink', prefersDark: true });
    expect(result.attributes).toEqual({ 'data-theme': 'dark', 'data-accent': 'emerald' });
    expect(result.metaThemeColor).toBe('#121212');
  });
});
