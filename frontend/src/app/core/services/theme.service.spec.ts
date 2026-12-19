import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Theme } from '../models/theme';
import { ThemeService } from './theme.service';

const THEME_STORAGE_KEY = 'tradeLens.theme';

function stubSystemPreference(prefersDark: boolean) {
  const matchMedia = vi.fn((query: string) => ({
    matches: prefersDark,
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => true,
  }) as MediaQueryList);

  vi.stubGlobal('matchMedia', matchMedia);
  return matchMedia;
}

describe('ThemeService', () => {
  let service: ThemeService;
  let originalThemeAttribute: string | null;

  beforeEach(() => {
    originalThemeAttribute = document.documentElement.getAttribute('data-theme');
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
  });

  afterEach(() => {
    window.localStorage.removeItem(THEME_STORAGE_KEY);
    if (originalThemeAttribute === null) {
      document.documentElement.removeAttribute('data-theme');
    } else {
      document.documentElement.setAttribute('data-theme', originalThemeAttribute);
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('creates with the light theme as its initial value', () => {
    expect(service.theme()).toBe('light');
  });

  it('restores a saved theme and applies it to the document', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    const matchMedia = stubSystemPreference(false);

    service.initialize();

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(matchMedia).not.toHaveBeenCalled();
  });

  it('uses the dark system preference when no theme is saved', () => {
    const matchMedia = stubSystemPreference(true);

    service.initialize();

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('uses the light system preference when the system is not dark', () => {
    stubSystemPreference(false);

    service.initialize();

    expect(service.theme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('falls back to the system preference for an invalid saved value', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'auto');
    stubSystemPreference(true);

    service.initialize();

    expect(service.theme()).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('auto');
  });

  it('defaults to light if the system preference cannot be read', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => {
      throw new Error('matchMedia unavailable');
    }));

    service.initialize();

    expect(service.theme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('sets the theme signal, document attribute, and stored preference', () => {
    service.setTheme('dark');

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('toggles in both directions and persists each selection', () => {
    service.setTheme('dark');
    service.toggleTheme();

    expect(service.theme()).toBe('light');
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');

    service.toggleTheme();

    expect(service.theme()).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('ignores localStorage read errors and uses the system preference', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    stubSystemPreference(true);

    service.initialize();

    expect(service.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('applies a selection even when localStorage writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });

    expect(() => service.setTheme('dark')).not.toThrow();
    expect(service.theme()).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
  });

  it('exposes a read-only theme signal', () => {
    const themeSignal = service.theme as { set?: (theme: Theme) => void };

    expect(themeSignal.set).toBeUndefined();
  });

  it('initializes only once', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    service.initialize();
    window.localStorage.setItem(THEME_STORAGE_KEY, 'light');

    service.initialize();

    expect(service.theme()).toBe('dark');
  });
});
