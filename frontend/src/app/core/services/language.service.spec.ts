import { DOCUMENT } from '@angular/common';
import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTransloco, TranslocoService } from '@jsverse/transloco';
import type { TranslocoLoader, Translation } from '@jsverse/transloco';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../public/i18n/en.json';
import spanish from '../../../../public/i18n/es.json';
import type { Language } from '../models/language';
import { LanguageService } from './language.service';

const LANGUAGE_STORAGE_KEY = 'tradeLens.language';

@Injectable()
class InMemoryTranslocoLoader implements TranslocoLoader {
  getTranslation(language: string): Observable<Translation> {
    return of(language === 'es' ? spanish : english);
  }
}

describe('LanguageService', () => {
  let service: LanguageService;
  let transloco: TranslocoService;
  let originalDocumentLanguage: string | null;
  let originalLanguagesDescriptor: PropertyDescriptor | undefined;
  let originalLanguageDescriptor: PropertyDescriptor | undefined;

  function setBrowserLanguages(languages: string[]): void {
    Object.defineProperty(window.navigator, 'languages', { configurable: true, value: languages });
    Object.defineProperty(window.navigator, 'language', {
      configurable: true,
      value: languages[0] ?? 'en',
    });
  }

  beforeEach(() => {
    originalDocumentLanguage = document.documentElement.getAttribute('lang');
    originalLanguagesDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'languages');
    originalLanguageDescriptor = Object.getOwnPropertyDescriptor(window.navigator, 'language');
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    setBrowserLanguages(['en-US']);

    TestBed.configureTestingModule({
      providers: [
        provideTransloco({
          config: {
            availableLangs: ['en', 'es'],
            defaultLang: 'en',
            fallbackLang: 'en',
            reRenderOnLangChange: true,
            prodMode: true,
            missingHandler: { useFallbackTranslation: true },
          },
          loader: InMemoryTranslocoLoader,
        }),
        LanguageService,
      ],
    });

    service = TestBed.inject(LanguageService);
    transloco = TestBed.inject(TranslocoService);
  });

  afterEach(() => {
    window.localStorage.removeItem(LANGUAGE_STORAGE_KEY);
    if (originalDocumentLanguage === null) {
      document.documentElement.removeAttribute('lang');
    } else {
      document.documentElement.setAttribute('lang', originalDocumentLanguage);
    }
    if (originalLanguagesDescriptor) {
      Object.defineProperty(window.navigator, 'languages', originalLanguagesDescriptor);
    } else {
      Reflect.deleteProperty(window.navigator, 'languages');
    }
    if (originalLanguageDescriptor) {
      Object.defineProperty(window.navigator, 'language', originalLanguageDescriptor);
    } else {
      Reflect.deleteProperty(window.navigator, 'language');
    }
    vi.restoreAllMocks();
  });

  it('creates with Transloco’s default active language', () => {
    expect(service.language()).toBe('en');
  });

  it('restores a saved language preference and updates the document', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'es');

    await service.initialize();

    expect(service.language()).toBe('es');
    expect(document.documentElement.getAttribute('lang')).toBe('es');
  });

  it('detects the Spanish browser locale es-ES', async () => {
    setBrowserLanguages(['es-ES']);

    await service.initialize();

    expect(service.language()).toBe('es');
    expect(document.documentElement.getAttribute('lang')).toBe('es');
  });

  it('detects English from the en-US browser locale', async () => {
    setBrowserLanguages(['en-US']);

    await service.initialize();

    expect(service.language()).toBe('en');
    expect(document.documentElement.getAttribute('lang')).toBe('en');
  });

  it('uses the first supported language from the browser preferences', async () => {
    setBrowserLanguages(['fr-FR', 'es-ES']);

    await service.initialize();

    expect(service.language()).toBe('es');
  });

  it('falls back to English for unsupported stored and browser languages', async () => {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'fr');
    setBrowserLanguages(['fr-FR']);

    await service.initialize();

    expect(service.language()).toBe('en');
    expect(transloco.config.fallbackLang).toBe('en');
  });

  it('changes language without reloading and persists the selection', async () => {
    await service.setLanguage('es');

    expect(service.language()).toBe('es');
    expect(transloco.getActiveLang()).toBe('es');
    expect(document.documentElement.getAttribute('lang')).toBe('es');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('es');

    await service.setLanguage('en');

    expect(service.language()).toBe('en');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  it('initializes only once', async () => {
    const firstInitialization = service.initialize();
    setBrowserLanguages(['es-ES']);

    await service.initialize();

    expect(service.language()).toBe('en');
    expect(service.initialize()).toBe(firstInitialization);
  });

  it('falls back to English when the requested translation cannot load', async () => {
    vi.spyOn(transloco, 'load').mockImplementation((language) =>
      language === 'es' ? throwError(() => new Error('translation unavailable')) : of(english),
    );

    await service.setLanguage('es');

    expect(service.language()).toBe('en');
    expect(document.documentElement.getAttribute('lang')).toBe('en');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en');
  });

  it('continues initialization when localStorage cannot be read', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    setBrowserLanguages(['es-ES']);

    await expect(service.initialize()).resolves.toBeUndefined();
    expect(service.language()).toBe('es');
  });

  it('applies a language when localStorage cannot be written', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });

    await expect(service.setLanguage('es')).resolves.toBeUndefined();
    expect(service.language()).toBe('es');
    expect(document.documentElement.getAttribute('lang')).toBe('es');
  });

  it('ignores a language outside the supported set', async () => {
    await service.setLanguage('fr' as Language);

    expect(service.language()).toBe('en');
    expect(transloco.getActiveLang()).toBe('en');
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBeNull();
  });

  it('keeps the translation JSON files structurally equivalent', () => {
    const collectKeys = (value: object, prefix = ''): string[] =>
      Object.entries(value).flatMap(([key, child]) => {
        const path = prefix ? `${prefix}.${key}` : key;
        return typeof child === 'object' && child !== null
          ? collectKeys(child, path)
          : [path];
      });

    expect(collectKeys(spanish).sort()).toEqual(collectKeys(english).sort());
  });
});
