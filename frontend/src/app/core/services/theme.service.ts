import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

import type { Theme } from '../models/theme';

const THEME_STORAGE_KEY = 'tradeLens.theme';
const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly currentTheme = signal<Theme>('light');
  private initialized = false;

  readonly theme = this.currentTheme.asReadonly();

  initialize(): void {
    if (this.initialized) {
      return;
    }

    this.initialized = true;
    const theme = this.readSavedTheme() ?? this.readSystemTheme();
    this.applyTheme(theme);
  }

  setTheme(theme: Theme): void {
    this.applyTheme(theme);
    this.persistTheme(theme);
  }

  toggleTheme(): void {
    this.setTheme(this.currentTheme() === 'light' ? 'dark' : 'light');
  }

  private applyTheme(theme: Theme): void {
    this.currentTheme.set(theme);
    this.document.documentElement.setAttribute('data-theme', theme);
  }

  private readSavedTheme(): Theme | null {
    try {
      const savedTheme = this.document.defaultView?.localStorage.getItem(THEME_STORAGE_KEY) ?? null;
      return this.isTheme(savedTheme) ? savedTheme : null;
    } catch {
      return null;
    }
  }

  private readSystemTheme(): Theme {
    try {
      return this.document.defaultView?.matchMedia(DARK_SCHEME_QUERY).matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  private persistTheme(theme: Theme): void {
    try {
      this.document.defaultView?.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Theme application must still work when browser storage is unavailable.
    }
  }

  private isTheme(value: string | null): value is Theme {
    return value === 'light' || value === 'dark';
  }
}
