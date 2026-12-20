import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';

import type { Language } from '../models/language';

const LANGUAGE_STORAGE_KEY = 'tradeLens.language';
const SUPPORTED_LANGUAGES: readonly Language[] = ['en', 'es'];

@Injectable({ providedIn: 'root' })
export class LanguageService {
  private readonly document = inject(DOCUMENT);
  private readonly transloco = inject(TranslocoService);
  private initialization: Promise<void> | null = null;

  readonly language = computed<Language>(() => {
    const activeLanguage = this.transloco.activeLang();
    return this.isLanguage(activeLanguage) ? activeLanguage : 'en';
  });

  initialize(): Promise<void> {
    if (this.initialization) {
      return this.initialization;
    }

    const language = this.readSavedLanguage() ?? this.detectBrowserLanguage();
    this.initialization = this.loadAndActivate(language, false);
    return this.initialization;
  }

  setLanguage(language: Language): Promise<void> {
    if (!this.isLanguage(language)) {
      return Promise.resolve();
    }

    return this.loadAndActivate(language, true);
  }

  private async loadAndActivate(language: Language, persist: boolean): Promise<void> {
    let activeLanguage = language;

    try {
      await firstValueFrom(this.transloco.load(language));
    } catch {
      activeLanguage = 'en';

      if (language !== 'en') {
        try {
          await firstValueFrom(this.transloco.load('en'));
        } catch {
          // Keep the application usable even if no translation file can be loaded.
        }
      }
    }

    this.transloco.setActiveLang(activeLanguage);
    this.document.documentElement.setAttribute('lang', activeLanguage);

    if (persist) {
      this.persistLanguage(activeLanguage);
    }
  }

  private readSavedLanguage(): Language | null {
    try {
      const savedLanguage = this.document.defaultView?.localStorage.getItem(LANGUAGE_STORAGE_KEY) ?? null;
      return this.isLanguage(savedLanguage) ? savedLanguage : null;
    } catch {
      return null;
    }
  }

  private detectBrowserLanguage(): Language {
    const navigator = this.document.defaultView?.navigator;
    const browserLanguages = navigator?.languages?.length
      ? navigator.languages
      : navigator?.language
        ? [navigator.language]
        : [];

    for (const browserLanguage of browserLanguages) {
      const primaryLanguage = browserLanguage.split('-')[0]?.toLowerCase();
      if (this.isLanguage(primaryLanguage)) {
        return primaryLanguage;
      }
    }

    return 'en';
  }

  private persistLanguage(language: Language): void {
    try {
      this.document.defaultView?.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // The language change still applies when browser storage is unavailable.
    }
  }

  private isLanguage(value: string | null | undefined): value is Language {
    return SUPPORTED_LANGUAGES.some((language) => language === value);
  }
}
