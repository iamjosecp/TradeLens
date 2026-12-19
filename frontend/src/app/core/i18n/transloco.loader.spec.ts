import { HttpClient, HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { TranslocoHttpLoader } from './transloco.loader';

describe('TranslocoHttpLoader', () => {
  let loader: TranslocoHttpLoader;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), TranslocoHttpLoader],
    });
    loader = TestBed.inject(TranslocoHttpLoader);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it.each(['en', 'es'])('loads the %s translation file from the public i18n directory', async (language) => {
    const response = { common: { loading: language } };
    const result = firstValueFrom(loader.getTranslation(language));

    http.expectOne({ method: 'GET', url: `/i18n/${language}.json` }).flush(response);

    await expect(result).resolves.toEqual(response);
  });

  it('propagates a failed translation request for the service to handle', async () => {
    const result = firstValueFrom(loader.getTranslation('es'));
    http.expectOne({ method: 'GET', url: '/i18n/es.json' }).flush('Unavailable', {
      status: 503,
      statusText: 'Service Unavailable',
    });

    await expect(result).rejects.toBeInstanceOf(HttpErrorResponse);
    await expect(result).rejects.toMatchObject({ status: 503 });
  });
});
