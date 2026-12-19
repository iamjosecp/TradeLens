import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { TradeAggregateResponse, TradeAggregationDimension } from '../../../trade/models/trade-aggregate';
import { DashboardPage } from './dashboard-page';

describe('DashboardPage', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<DashboardPage>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        DashboardPage,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish }, preloadLangs: true,
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en', reRenderOnLangChange: true },
        }),
      ],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(DashboardPage);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    fixture.destroy();
  });

  function flushInitialRequests(): void {
    http.expectOne('/api/v1/countries').flush([
      { id: 'FR', name: 'France', description: 'Example reporter' },
      { id: 'DE', name: 'Germany', description: 'Example partner' },
    ]);
    http.expectOne('/api/v1/products').flush([
      { id: '090111', name: 'Coffee', description: 'Example HS item' },
    ]);
    for (const groupBy of ['PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP'] as const) {
      http.expectOne((request) => request.url === '/api/v1/traders/aggregates' && request.params.get('groupBy') === groupBy)
        .flush(responseFor(groupBy));
    }
    fixture.detectChanges();
  }

  function responseFor(groupBy: TradeAggregationDimension): TradeAggregateResponse {
    const row = {
      groupBy,
      datasetCode: 'DS-045409', frequency: 'A', flow: 'EXPORT', indicator: 'TRADE_VALUE',
      reporterId: 'FR', partnerId: 'DE', productId: '090111', period: '2025-01-01',
      value: 250, observationCount: 1,
    } as const;
    return { content: [row], truncated: false, limit: 500 };
  }

  it('loads real country, product, and bounded aggregate contracts', () => {
    flushInitialRequests();
    expect(fixture.nativeElement.querySelector('h1')?.textContent).toContain('Global trade overview');
    expect(fixture.nativeElement.querySelectorAll('app-dashboard-view-selector button')).toHaveLength(4);
    expect(fixture.nativeElement.querySelector('app-trade-globe')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#trade-dataset-code')).not.toBeNull();
  });

  it('switches presentation without refetching aggregate data', () => {
    flushInitialRequests();
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('app-dashboard-view-selector button'),
    ) as HTMLButtonElement[];
    const mapButton = buttons.find((button) => button.textContent?.includes('Map'))!;
    mapButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('app-trade-flow-map')).toHaveLength(1);
    http.expectNone('/api/v1/traders/aggregates');
  });

  it('passes applied filters to all aggregate queries', () => {
    flushInitialRequests();
    const dataset = fixture.nativeElement.querySelector('#trade-dataset-code') as HTMLInputElement;
    dataset.value = 'DS-045409';
    dataset.dispatchEvent(new Event('input'));
    const submit = fixture.nativeElement.querySelector('app-trade-filters button[type="submit"]') as HTMLButtonElement;
    submit.click();
    fixture.detectChanges();
    for (const groupBy of ['PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP'] as const) {
      const request = http.expectOne((candidate) => candidate.url === '/api/v1/traders/aggregates' && candidate.params.get('groupBy') === groupBy);
      expect(request.request.params.get('datasetCode')).toBe('DS-045409');
      request.flush(responseFor(groupBy));
    }
    fixture.detectChanges();
  });
});
