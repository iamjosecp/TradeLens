import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../models/country';
import { countryRoutes } from '../../country.routes';
import { CountryPage } from './country-page';
import { CountryProfilePage } from './country-profile-page';
import { CountryComparisonPage } from './country-comparison-page';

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
        provideRouter([{
          path: 'countries',
          children: countryRoutes.map(({ loadComponent, ...route }) => ({
            ...route,
            component: route.path === '' ? CountryPage
              : route.path === 'compare' ? CountryComparisonPage
              : CountryProfilePage,
          })),
        }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushInitialMaps(countrySelected = false): void {
    const requests = http.match((request) => request.url === aggregatesUrl);
    expect(requests).toHaveLength(countrySelected ? 5 : 3);
    if (!countrySelected) {
      expect(requests.map(({ request }) => request.params.get('groupBy'))).toEqual(['RELATIONSHIP', 'PERIOD', 'PARTNER']);
      expect(requests.every(({ request }) => !request.params.has('reporterId'))).toBe(true);
    } else {
      http.expectOne('/api/v1/products').flush([]);
    }
    for (const request of requests) request.flush({ content: [], truncated: false, limit: 500 });
  }

  it('loads the catalog without selecting a default country', async () => {
    const harness = await RouterTestingHarness.create('/countries');
    flushInitialMaps();
    http.expectOne(countriesUrl).flush([peru, chile]);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Countries');
    expect(harness.routeNativeElement?.querySelector('app-country-overview h1')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-trade-trend-chart')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-top-partners')).not.toBeNull();
    expect(
      (harness.routeNativeElement?.querySelector('app-country-search input') as HTMLInputElement).value,
    ).toBe('');
    expect(TestBed.inject(Router).url).toBe('/countries');
    harness.fixture.destroy();
  });

  it('filters only the directory while searching and opens the selected profile on its own route', async () => {
    const harness = await RouterTestingHarness.create('/countries');
    flushInitialMaps();
    http.expectOne(countriesUrl).flush([peru, chile]);
    harness.detectChanges();

    const map = harness.routeNativeElement?.querySelector('app-trade-flow-map');
    const input = harness.routeNativeElement?.querySelector('app-country-search input') as HTMLInputElement;
    input.value = 'perú';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();

    const catalog = harness.routeNativeElement?.querySelector('app-country-catalog');
    expect(catalog?.querySelectorAll('li')).toHaveLength(1);
    expect(catalog?.textContent).toContain('Peru');
    expect(harness.routeNativeElement?.querySelector('app-trade-flow-map')).toBe(map);
    http.expectNone((request) => request.url === aggregatesUrl || request.url.startsWith(countriesUrl));

    (catalog?.querySelector('button') as HTMLButtonElement).click();
    await harness.fixture.whenStable();
    flushInitialMaps(true);
    http.expectOne(countriesUrl).flush([peru, chile]);
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toBe('/countries/PE');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Peru');
    expect(harness.routeNativeElement?.querySelector('app-country-catalog')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-country-comparison')).toBeNull();
  });

  it('redirects an existing country bookmark to the profile', async () => {
    await RouterTestingHarness.create('/countries?country=PE#profile');
    expect(TestBed.inject(Router).url).toBe('/countries/PE');
    flushInitialMaps(true);
    http.expectOne(countriesUrl).flush([peru]);
    http.expectOne(`${countriesUrl}/PE`).flush(peru);
  });

  it('loads filtered chart and map aggregates for the selected country', async () => {
    const harness = await RouterTestingHarness.create('/countries/PE');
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
    const harness = await RouterTestingHarness.create('/countries/PE');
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
    expect(TestBed.inject(Router).url).toBe('/countries/compare?compare=PE,CL');
    http.expectOne(countriesUrl).flush([peru, chile]);
    http.expectOne('/api/v1/products').flush([]);
    expect(harness.routeNativeElement?.querySelector('app-trade-flow-map')).toBeNull();
    const requests = http.match((request) => request.url === aggregatesUrl);
    expect(requests).toHaveLength(2);
    expect(requests.map((request) => request.request.params.get('reporterId'))).toEqual(['PE', 'CL']);
    expect(requests.every((request) => request.request.params.get('groupBy') === 'PRODUCT')).toBe(true);
    for (const request of requests) request.flush({ content: [], truncated: false, limit: 100 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('No trade groups are available to compare.');
    const perspective = harness.routeNativeElement?.querySelector('#comparison-results select') as HTMLSelectElement;
    perspective.value = 'partnerId';
    perspective.dispatchEvent(new Event('change', { bubbles: true }));
    const partners = http.match((request) => request.url === aggregatesUrl);
    expect(partners.map(({ request }) => request.params.get('partnerId'))).toEqual(['PE', 'CL']);
    expect(partners.every(({ request }) => !request.params.has('reporterId'))).toBe(true);
    for (const request of partners) request.flush({ content: [], truncated: false, limit: 100 });
    harness.fixture.destroy();
  });
});
