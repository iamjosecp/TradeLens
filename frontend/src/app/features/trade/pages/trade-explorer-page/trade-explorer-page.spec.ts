import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { Product } from '../../../product/models/product';
import type { PageResponse } from '../../../../shared/models/page-response';
import type { TradeObservation } from '../../models/trade-observation';
import { tradeRoutes } from '../../trade.routes';
import { TradeExplorerPage } from './trade-explorer-page';

describe('TradeExplorerPage', () => {
  const countries: Country[] = [
    { id: 'DE', name: 'Germany', description: 'Federal Republic of Germany' },
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
  ];
  const products: Product[] = [{ id: '0901', name: 'Coffee', description: 'Coffee products' }];
  const observation: TradeObservation = {
    id: 21,
    reporterId: 'PE',
    partnerId: 'DE',
    productId: '0901',
    datasetCode: 'dataset-A',
    frequency: 'M',
    flow: 'EXP',
    indicator: 'VALUE_EUR',
    period: '2024-03-15',
    value: 1234.5,
    flag: null,
  };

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
          path: 'trade',
          children: tradeRoutes.map(({ loadComponent, ...route }) => ({ ...route, component: TradeExplorerPage })),
        }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushCatalogs(): void {
    http.expectOne({ method: 'GET', url: '/api/v1/countries' }).flush(countries);
    http.expectOne({ method: 'GET', url: '/api/v1/products' }).flush(products);
  }

  function flushSearch(
    options: {
      content?: TradeObservation[];
      number?: number;
      size?: number;
      totalElements?: number;
      totalPages?: number;
    } = {},
  ) {
    const request = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/v1/traders/search',
    );
    request.flush({
      content: options.content ?? [observation],
      page: {
        number: options.number ?? 0,
        size: options.size ?? 50,
        totalElements: options.totalElements ?? 1,
        totalPages: options.totalPages ?? 1,
      },
    } satisfies PageResponse<TradeObservation>);
    return request;
  }

  it('opens the charts with the same filters without fetching a page of observations', async () => {
    const harness = await RouterTestingHarness.create('/trade?reporterId=PE&productId=0901&page=1');
    flushCatalogs();
    flushSearch({ number: 1, totalPages: 2 });
    harness.detectChanges();
    http.expectNone((request) => request.url === '/api/v1/traders/aggregates');
    const openCharts = harness.routeNativeElement?.querySelector('#observations a') as HTMLAnchorElement;
    openCharts.click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toContain('/trade/charts?');
    http.expectNone((request) => request.url === '/api/v1/traders/search');
    flushCatalogs();
    const requests = http.match((request) => request.url === '/api/v1/traders/aggregates');
    expect(requests.map(({ request }) => request.params.get('groupBy'))).toEqual(['PERIOD', 'PRODUCT']);
    for (const request of requests) {
      expect(request.request.params.get('reporterId')).toBe('PE');
      expect(request.request.params.get('productId')).toBe('0901');
      expect(request.request.params.has('page')).toBe(false);
      request.flush({ content: [], truncated: false, limit: 500 });
    }
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('app-trade-observation-table')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('app-trade-trend-chart')).not.toBeNull();
    const observations = harness.routeNativeElement?.querySelector('#charts a') as HTMLAnchorElement;
    expect(observations.getAttribute('href')).toContain('productId=0901');
    expect(observations.getAttribute('href')).toContain('page=1');
  });

  it('restores supported filters, pagination, and sort from the URL into one bounded API query', async () => {
    const harness = await RouterTestingHarness.create(
      '/trade?reporterId=PE&partnerId=DE&productId=0901&datasetCode=dataset-A&frequency=M&flow=EXP&indicator=VALUE_EUR&from=2024-01-01&to=2024-12-31&minValue=0&maxValue=1000&page=1&size=20&sort=value,asc',
    );
    flushCatalogs();
    const request = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/v1/traders/search',
    );

    expect(request.request.params.get('reporterId')).toBe('PE');
    expect(request.request.params.get('partnerId')).toBe('DE');
    expect(request.request.params.get('productId')).toBe('0901');
    expect(request.request.params.get('datasetCode')).toBe('dataset-A');
    expect(request.request.params.get('frequency')).toBe('M');
    expect(request.request.params.get('flow')).toBe('EXP');
    expect(request.request.params.get('indicator')).toBe('VALUE_EUR');
    expect(request.request.params.get('from')).toBe('2024-01-01');
    expect(request.request.params.get('to')).toBe('2024-12-31');
    expect(request.request.params.get('minValue')).toBe('0');
    expect(request.request.params.get('maxValue')).toBe('1000');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('size')).toBe('20');
    expect(request.request.params.get('sort')).toBe('value,asc');

    request.flush({
      content: [observation],
      page: { number: 1, size: 20, totalElements: 21, totalPages: 2 },
    } satisfies PageResponse<TradeObservation>);
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(
      'Trade explorer',
    );
    expect(
      (harness.routeNativeElement?.querySelector('#trade-reporter-search') as HTMLInputElement)
        .value,
    ).toBe('Peru');
    expect(
      (harness.routeNativeElement?.querySelector('#trade-product-search') as HTMLInputElement)
        .value,
    ).toBe('0901 · Coffee');
    expect(harness.routeNativeElement?.querySelector('tbody tr')?.textContent).toContain('Coffee');
    expect(
      harness.routeNativeElement?.querySelector('app-trade-pagination')?.textContent,
    ).toContain('Page 2 of 2');
    expect(TestBed.inject(Router).url).toContain('page=1');
    harness.fixture.destroy();
  });

  it('updates URL filters, server pages, and API sort without loading a full result set', async () => {
    const harness = await RouterTestingHarness.create('/trade');
    flushCatalogs();
    const firstSearch = flushSearch({ content: [], totalElements: 121, totalPages: 3 });
    expect(firstSearch.request.params.get('size')).toBe('50');
    harness.detectChanges();

    const reporter = harness.routeNativeElement?.querySelector(
      '#trade-reporter-search',
    ) as HTMLInputElement;
    reporter.value = 'Peru';
    reporter.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
    (
      harness.routeNativeElement?.querySelector(
        '#trade-reporter-search-option-0',
      ) as HTMLButtonElement
    ).click();
    harness.detectChanges();
    (
      harness.routeNativeElement?.querySelector(
        'app-trade-filters button[type="submit"]',
      ) as HTMLButtonElement
    ).click();

    const filteredSearch = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/v1/traders/search',
    );
    expect(filteredSearch.request.params.get('reporterId')).toBe('PE');
    expect(filteredSearch.request.params.get('page')).toBe('0');
    filteredSearch.flush({
      content: [observation],
      page: { number: 0, size: 50, totalElements: 121, totalPages: 3 },
    } satisfies PageResponse<TradeObservation>);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toContain('reporterId=PE');

    const nextButton = Array.from(
      harness.routeNativeElement?.querySelectorAll('app-trade-pagination nav button') ?? [],
    ).find((button) => button.textContent?.trim() === 'Next') as HTMLButtonElement;
    nextButton.click();
    const nextSearch = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/v1/traders/search',
    );
    expect(nextSearch.request.params.get('page')).toBe('1');
    expect(nextSearch.request.params.get('reporterId')).toBe('PE');
    nextSearch.flush({
      content: [observation],
      page: { number: 1, size: 50, totalElements: 121, totalPages: 3 },
    } satisfies PageResponse<TradeObservation>);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toContain('page=1');

    const periodHeader = Array.from(harness.routeNativeElement?.querySelectorAll('th') ?? []).find(
      (header) => header.textContent?.includes('Period'),
    ) as HTMLTableCellElement;
    (periodHeader.querySelector('button') as HTMLButtonElement).click();
    const sortedSearch = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/v1/traders/search',
    );
    expect(sortedSearch.request.params.get('sort')).toBe('period,asc');
    expect(sortedSearch.request.params.get('page')).toBe('0');
    expect(sortedSearch.request.params.get('reporterId')).toBe('PE');
    sortedSearch.flush({
      content: [observation],
      page: { number: 0, size: 50, totalElements: 121, totalPages: 3 },
    });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toContain('sort=period,asc');
    harness.fixture.destroy();
  });

  it('sanitizes invalid ranges and unsupported URL pagination before querying', async () => {
    const harness = await RouterTestingHarness.create(
      '/trade?from=2025-03-01&to=2025-01-01&minValue=10&maxValue=1&page=-1&size=500&sort=unknown,asc',
    );
    flushCatalogs();
    const request = http.expectOne(
      (candidate) => candidate.method === 'GET' && candidate.url === '/api/v1/traders/search',
    );

    expect(request.request.params.has('from')).toBe(false);
    expect(request.request.params.has('to')).toBe(false);
    expect(request.request.params.has('minValue')).toBe(false);
    expect(request.request.params.has('maxValue')).toBe(false);
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('50');
    expect(request.request.params.get('sort')).toBe('period,desc');
    request.flush({ content: [], page: { number: 0, size: 50, totalElements: 0, totalPages: 0 } });
    harness.fixture.destroy();
  });
});
