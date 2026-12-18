import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import type { Country } from '../models/country';
import { CountryService } from './country.service';

describe('CountryService', () => {
  const endpoint = '/api/v1/countries';
  const peru: Country = { id: 'PE', name: 'Peru', description: 'Peru' };

  let service: CountryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CountryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeInstanceOf(CountryService);
  });

  it('gets countries without a filter', async () => {
    const result = firstValueFrom(service.getAll());
    http.expectOne({ method: 'GET', url: endpoint }).flush([peru]);

    await expect(result).resolves.toEqual([peru]);
  });

  it('sends the trimmed name filter', async () => {
    const result = firstValueFrom(service.getAll('  peRu  '));
    http.expectOne({ method: 'GET', url: `${endpoint}?name=peRu` }).flush([peru]);

    await expect(result).resolves.toEqual([peru]);
  });

  it.each(['', ' \t '])('omits a blank name filter (%j)', async (name) => {
    const result = firstValueFrom(service.getAll(name));
    http.expectOne({ method: 'GET', url: endpoint }).flush([peru]);

    await expect(result).resolves.toEqual([peru]);
  });

  it('returns an empty list when no countries match', async () => {
    const result = firstValueFrom(service.getAll('Unknown'));
    http.expectOne({ method: 'GET', url: `${endpoint}?name=Unknown` }).flush([]);

    await expect(result).resolves.toEqual([]);
  });

  it('gets a country by its ID', async () => {
    const result = firstValueFrom(service.getById('PE'));
    http.expectOne({ method: 'GET', url: `${endpoint}/PE` }).flush(peru);

    await expect(result).resolves.toEqual(peru);
  });

  it('encodes a country ID and propagates a not-found response', async () => {
    const problem = {
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Country not found: PE+#?',
    };
    const result = firstValueFrom(service.getById('PE+#?'));
    const request = http.expectOne({ method: 'GET', url: `${endpoint}/PE%2B%23%3F` });
    request.flush(problem, { status: 404, statusText: 'Not Found' });

    await expect(result).rejects.toMatchObject({ status: 404, error: problem });
  });
});
