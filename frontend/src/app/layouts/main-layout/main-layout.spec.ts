import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../public/i18n/en.json';
import spanish from '../../../../public/i18n/es.json';
import { routes } from '../../app.routes';

vi.mock('echarts/core', () => ({
  init: () => ({ setOption: vi.fn(), resize: vi.fn(), dispose: vi.fn() }),
  use: vi.fn(),
}));

describe('MainLayout', () => {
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
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushDashboardRequests(): void {
    http.expectOne('/api/v1/countries').flush([]);
    http.expectOne('/api/v1/products').flush([]);
    flushOverview();
  }

  function flushOverview(): void {
    for (const groupBy of ['PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP']) {
      http
        .expectOne(
          (request) =>
            request.url === '/api/v1/traders/aggregates' && request.params.get('groupBy') === groupBy,
        )
        .flush({
          content: [{
            groupBy,
            datasetCode: 'DS-045409', frequency: 'A', flow: 'EXPORT', indicator: 'TRADE_VALUE',
            reporterId: 'FR', partnerId: 'DE', productId: '090111', period: '2025-01-01',
            value: 250, observationCount: 1,
          }],
          truncated: false,
          limit: 500,
        });
    }
  }

  it('prefetches only the aggregate data on Home and reuses it on the dashboard', async () => {
    const harness = await RouterTestingHarness.create('/');
    flushOverview();
    http.expectNone((request) => request.url === '/api/v1/ingestions');
    http.expectNone('/api/v1/traders');
    http.expectNone((request) => request.url === '/api/v1/traders/search');
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('app-home-data-overview app-trade-trend-chart')).not.toBeNull();

    await harness.navigateByUrl('/dashboard');
    http.expectOne('/api/v1/countries').flush([]);
    http.expectOne('/api/v1/products').flush([]);
    http.expectNone((request) => request.url === '/api/v1/traders/aggregates');
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('app-trade-globe')).not.toBeNull();
  });

  it('keeps one global header and shows contextual navigation on analysis routes', async () => {
    const harness = await RouterTestingHarness.create('/dashboard');
    flushDashboardRequests();
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelectorAll('app-header')).toHaveLength(1);
    expect(harness.routeNativeElement?.querySelector('app-sidebar')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(
      'Global trade overview',
    );
    expect(harness.routeNativeElement?.querySelector('app-dashboard-page')).not.toBeNull();
  });

  it('supports all requested public routes and marks the active header link', async () => {
    const harness = await RouterTestingHarness.create('/dashboard');
    flushDashboardRequests();
    const routeTitles = [
      { path: '/dashboard', title: 'Global trade overview' },
      { path: '/countries', title: 'Countries' },
      { path: '/products', title: 'Products' },
      { path: '/trade', title: 'Trade explorer' },
    ];

    for (const route of routeTitles) {
      await harness.navigateByUrl(route.path);
      if (route.path === '/countries') {
        http.expectOne('/api/v1/countries').flush([]);
        for (const groupBy of ['RELATIONSHIP', 'PERIOD', 'PARTNER']) {
          http.expectOne((request) => request.url === '/api/v1/traders/aggregates' &&
            request.params.get('groupBy') === groupBy).flush({ content: [], truncated: false, limit: 500 });
        }
      }
      if (route.path === '/products') {
        http.expectOne('/api/v1/products').flush([]);
        http.expectOne((request) => request.url === '/api/v1/traders/aggregates' &&
          request.params.get('groupBy') === 'PRODUCT').flush({ content: [], truncated: false, limit: 500 });
      }
      if (route.path === '/trade') {
        http.expectOne('/api/v1/countries').flush([]);
        http.expectOne('/api/v1/products').flush([]);
        http
          .expectOne((request) => request.url === '/api/v1/traders/search')
          .flush({
            content: [],
            page: { number: 0, size: 50, totalElements: 0, totalPages: 0 },
          });
      }
      harness.detectChanges();

      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(route.title);
      expect(harness.routeNativeElement?.querySelector('app-sidebar')).not.toBeNull();
      expect(
        harness.routeNativeElement?.querySelector('.primary-navigation a[aria-current="page"]')
          ?.textContent,
      ).toContain(route.title === 'Global trade overview' ? 'Dashboard' : route.title);
      if (route.path === '/trade') {
        expect(harness.routeNativeElement?.querySelector('#filters')).not.toBeNull();
        expect(harness.routeNativeElement?.querySelector('#observations')).not.toBeNull();
        expect(
          harness.routeNativeElement?.querySelector(
            '.section-navigation a[href="/trade#trade-flows"]',
          ),
        ).toBeNull();
      }
    }

    await harness.navigateByUrl('/');
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('app-sidebar')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(
      'See the world through trade',
    );
    expect(harness.routeNativeElement?.querySelectorAll('.primary-navigation a')).toHaveLength(5);
    expect(harness.routeNativeElement?.textContent).not.toContain('Ingestions');
  });

  it('uses the dashboard sidebar to reach analysis without changing the selected visualization', async () => {
    const harness = await RouterTestingHarness.create('/dashboard');
    flushDashboardRequests();
    const visualizationsLink = harness.routeNativeElement?.querySelector(
      '.section-navigation a[href="/dashboard#visualizations"]',
    ) as HTMLAnchorElement;

    visualizationsLink.click();
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(harness.routeNativeElement?.querySelector('#visualizations app-trade-globe')).not.toBeNull();
    expect(visualizationsLink.getAttribute('aria-current')).toBe('location');
    http.expectNone((request) => request.url === '/api/v1/traders/aggregates');
  });
});
