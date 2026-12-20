import { Component, input, output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import type { TradeAggregateSet } from '../../../trade/models/trade-aggregate-set';
import type { Country } from '../../models/country';
import { CountryTradeAnalysis } from './country-trade-analysis';
import { TradeTrendChart } from '../../../dashboard/components/trade-trend-chart/trade-trend-chart';
import { TopPartners } from '../../../dashboard/components/top-partners/top-partners';
import { ProductBreakdown } from '../../../dashboard/components/product-breakdown/product-breakdown';
import { TradeFlowMap } from '../../../dashboard/components/trade-flow-map/trade-flow-map';
import { TradeGlobe } from '../../../home/components/trade-globe/trade-globe';

@Component({ selector: 'app-trade-trend-chart', template: '<div data-trend></div>' })
class TrendChartStub { readonly response = input<TradeAggregateResponse | null>(null); }
@Component({ selector: 'app-top-partners', template: '<div data-partners></div>' })
class TopPartnersStub {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly countries = input<readonly unknown[]>([]);
}
@Component({ selector: 'app-product-breakdown', template: '<div data-products></div>' })
class ProductBreakdownStub {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly products = input<readonly unknown[]>([]);
}
@Component({ selector: 'app-trade-flow-map', template: '<div data-map [attr.data-expanded]="expanded()"></div>' })
class TradeFlowMapStub {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly focusedCountryId = input<string | null>(null);
  readonly expanded = input(false);
  readonly countrySelected = output<string>();
}
@Component({ selector: 'app-trade-globe', template: '<div data-globe [attr.data-wide]="wide()"></div>' })
class TradeGlobeStub {
  readonly relationships = input<readonly unknown[]>([]);
  readonly wide = input(false);
}

describe('CountryTradeAnalysis', () => {
  const countries: Country[] = [
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
    { id: 'CL', name: 'Chile', description: 'Republic of Chile' },
  ];
  const groupedResponse = (groupBy: string): TradeAggregateResponse => ({
    content: [{
      groupBy: groupBy as TradeAggregateResponse['content'][number]['groupBy'],
      datasetCode: 'DS-045409', frequency: 'M', flow: '1', indicator: 'VALUE_IN_EUROS',
      reporterId: 'PE', partnerId: 'CL', productId: '090111', period: '2025-01-01',
      value: 12500.75, observationCount: 12,
    }],
    truncated: false,
    limit: 500,
  });
  const analysis: TradeAggregateSet = {
    periods: groupedResponse('PERIOD'),
    partners: groupedResponse('PARTNER'),
    products: groupedResponse('PRODUCT'),
    relationships: groupedResponse('RELATIONSHIP'),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        CountryTradeAnalysis,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish }, preloadLangs: true,
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en', reRenderOnLangChange: true },
        }),
      ],
    })
      .overrideComponent(CountryTradeAnalysis, {
        remove: { imports: [TradeTrendChart, TopPartners, ProductBreakdown, TradeFlowMap, TradeGlobe] },
        add: { imports: [TrendChartStub, TopPartnersStub, ProductBreakdownStub, TradeFlowMapStub, TradeGlobeStub] },
      })
      .compileComponents();
  });

  function createAnalysis(value: TradeAggregateSet | null = null) {
    const fixture = TestBed.createComponent(CountryTradeAnalysis);
    fixture.componentRef.setInput('analysis', value);
    fixture.componentRef.setInput('countries', countries);
    fixture.detectChanges();
    return fixture;
  }

  it('shows an honest empty state before any aggregate request', () => {
    const fixture = createAnalysis();
    expect(fixture.nativeElement.textContent).toContain('Trade aggregates have not been requested.');
    expect(fixture.nativeElement.querySelector('[data-trend]')).toBeNull();
    fixture.destroy();
  });

  it('reuses the dashboard trend, partner, product, and 2D map visualizations', () => {
    const fixture = createAnalysis(analysis);
    expect(fixture.nativeElement.querySelector('[data-trend]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-partners]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-products]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('[data-map]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    fixture.destroy();
  });

  it('switches between the expanded map and the wide 3D globe', () => {
    const fixture = createAnalysis(analysis);
    expect(fixture.nativeElement.querySelector('[data-map]')?.getAttribute('data-expanded')).toBe('true');
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const globeButton = buttons.find((button) => button.textContent?.includes('Globe'))!;
    globeButton.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-map]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-globe]')?.getAttribute('data-wide')).toBe('true');
    fixture.destroy();
  });

  it('discloses truncation and empty results without presenting them as zero', () => {
    const truncated = {
      ...analysis,
      products: { ...analysis.products, truncated: true },
    };
    const fixture = createAnalysis(truncated);
    expect(fixture.nativeElement.textContent).toContain('The server returned at most 500 groups; results are incomplete.');
    fixture.destroy();

    const empty = Object.fromEntries(
      Object.entries(analysis).map(([key, response]) => [key, { ...response, content: [] }]),
    ) as unknown as TradeAggregateSet;
    const emptyFixture = createAnalysis(empty);
    expect(emptyFixture.nativeElement.textContent).toContain('No grouped trade observations are available for these criteria.');
    expect(emptyFixture.nativeElement.querySelector('[data-trend]')).toBeNull();
    emptyFixture.destroy();
  });

  it('displays the error and retry action, and translates the not-requested state', () => {
    const errorFixture = TestBed.createComponent(CountryTradeAnalysis);
    errorFixture.componentRef.setInput('hasError', true);
    errorFixture.detectChanges();
    let retried = false;
    errorFixture.componentInstance.retry.subscribe(() => (retried = true));
    expect(errorFixture.nativeElement.textContent).toContain('The trade analysis could not be loaded.');
    (errorFixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retried).toBe(true);
    errorFixture.destroy();

    const fixture = createAnalysis();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aún no se han solicitado agregados comerciales.');
    fixture.destroy();
  });
});
