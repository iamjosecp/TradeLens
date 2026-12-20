import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../models/country';
import { CountryExplorerFacade } from '../../services/country-explorer.facade';
import { CountryPage } from './country-page';

describe('CountryPage', () => {
  const countriesUrl = '/api/v1/countries';
  const aggregatesUrl = '/api/v1/traders/aggregates';
  const peru: Country = { id: 'PE', name: 'Peru', description: 'Republic of Peru' };
  const chile: Country = { id: 'CL', name: 'Chile', description: 'Republic of Chile' };

  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: {
            availableLangs: ['en', 'es'],
            defaultLang: 'en',
            fallbackLang: 'en',
            reRenderOnLangChange: true,
          },
        }),
      ],
      providers: [
        provideRouter([{ path: 'countries', component: CountryPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushInitialMaps(countrySelected = false): void {
    const requests = http.match((request) => request.url === aggregatesUrl);
    expect(requests).toHaveLength(countrySelected ? 6 : 1);
    expect(requests[0]?.request.params.get('groupBy')).toBe('RELATIONSHIP');
    expect(requests[0]?.request.params.has('reporterId')).toBe(false);
    for (const request of requests) request.flush({ content: [], truncated: false, limit: 500 });
  }

  it('loads the catalog without selecting a default country', async () => {
    const harness = await RouterTestingHarness.create('/countries');
    flushInitialMaps();
    http.expectOne(countriesUrl).flush([peru, chile]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Countries');
    expect(harness.routeNativeElement?.querySelector('app-country-overview h1')).toBeNull();
    expect(
      (harness.routeNativeElement?.querySelector('app-country-search input') as HTMLInputElement).value,
    ).toBe('');
    expect(TestBed.inject(Router).url).toBe('/countries');
    harness.fixture.destroy();
  });

  it('restores a selected country and comparison IDs from the URL', async () => {
    const harness = await RouterTestingHarness.create('/countries?country=PE&compare=PE,CL');
    flushInitialMaps(true);
    const requests = http.match((request) => request.url.startsWith(countriesUrl));
    expect(requests.map((request) => request.request.url)).toEqual([
      countriesUrl,
      `${countriesUrl}/PE`,
    ]);
    requests[0]!.flush([peru, chile]);
    requests[1]!.flush(peru);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('#profile h1')?.textContent).toContain('Peru');
    expect(TestBed.inject(CountryExplorerFacade).comparisonCountryIds()).toEqual(['PE', 'CL']);
    expect(harness.routeNativeElement?.querySelector('#comparison-results button')).not.toBeNull();
    harness.fixture.destroy();
  });

  it('loads filtered chart and map aggregates for the selected country', async () => {
    const harness = await RouterTestingHarness.create('/countries?country=PE');
    flushInitialMaps(true);
    http.expectOne(countriesUrl).flush([peru, chile]);
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
    harness.detectChanges();
    const dates = Array.from(
      harness.routeNativeElement?.querySelectorAll('#profile input[type="date"]') ?? [],
    ) as HTMLInputElement[];
    dates[0]!.value = '2024-01-01';
    dates[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    dates[1]!.value = '2024-12-31';
    dates[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    harness.detectChanges();

    (harness.routeNativeElement?.querySelector('#profile button') as HTMLButtonElement).click();
    const requests = http.match((candidate) => candidate.url === aggregatesUrl);
    expect(requests.map((request) => request.request.params.get('groupBy'))).toEqual([
      'PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP', 'RELATIONSHIP',
    ]);
    for (const [index, request] of requests.entries()) {
      expect(request.request.params.get(index === 4 ? 'partnerId' : 'reporterId')).toBe('PE');
      expect(request.request.params.get('from')).toBe('2024-01-01');
      expect(request.request.params.get('to')).toBe('2024-12-31');
      expect(request.request.params.get('limit')).toBe('500');
      request.flush({ content: [], truncated: false, limit: 500 });
    }
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('No grouped trade observations are available');
    harness.fixture.destroy();
  });

  it('does not send an invalid date range to the API', async () => {
    const harness = await RouterTestingHarness.create('/countries?country=PE');
    flushInitialMaps(true);
    http.expectOne(countriesUrl).flush([peru]);
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
    harness.detectChanges();
    const dates = Array.from(
      harness.routeNativeElement?.querySelectorAll('#profile input[type="date"]') ?? [],
    ) as HTMLInputElement[];
    dates[0]!.value = '2025-02-01';
    dates[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    dates[1]!.value = '2025-01-01';
    dates[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    harness.detectChanges();
    const button = harness.routeNativeElement?.querySelector('#profile button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(harness.routeNativeElement?.textContent).toContain('The start date must not be after the end date.');
    http.expectNone(aggregatesUrl);
    harness.fixture.destroy();
  });

  it('compares the two URL-selected countries using the same product grouping', async () => {
    const harness = await RouterTestingHarness.create('/countries?compare=PE,CL');
    flushInitialMaps();
    http.expectOne(countriesUrl).flush([peru, chile]);
    harness.detectChanges();
    (harness.routeNativeElement?.querySelector('#comparison-results button[aria-pressed="true"]') as HTMLButtonElement).click();
    const requests = http.match((request) => request.url === aggregatesUrl);
    expect(requests).toHaveLength(2);
    expect(requests.map((request) => request.request.params.get('reporterId'))).toEqual(['PE', 'CL']);
    expect(requests.every((request) => request.request.params.get('groupBy') === 'PRODUCT')).toBe(true);
    for (const request of requests) request.flush({ content: [], truncated: false, limit: 100 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('No trade groups are available to compare.');
    harness.fixture.destroy();
  });
});
