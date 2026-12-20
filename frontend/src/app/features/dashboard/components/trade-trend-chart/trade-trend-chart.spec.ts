import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { TranslocoTestingModule } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import { ThemeService } from '../../../../core/services/theme.service';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { aggregateSeriesFor } from '../../models/aggregate-series';
import { EChartsCanvas } from '../echarts-canvas/echarts-canvas';
import { TradeTrendChart, trendPointsForSeries } from './trade-trend-chart';

@Component({
  selector: 'app-echarts-canvas',
  template: '<div data-chart [attr.aria-label]="ariaLabel"></div>',
})
class EChartsCanvasStub {
  @Input() ariaLabel = '';
  @Input() options: EChartsCoreOption = {};
}

const aggregates: TradeAggregate[] = [
  {
    groupBy: 'PERIOD',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: 'PE',
    partnerId: null,
    productId: null,
    period: '2025-02-01',
    value: 0,
    observationCount: 1,
  },
  {
    groupBy: 'PERIOD',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: 'PE',
    partnerId: null,
    productId: null,
    period: '2025-01-01',
    value: 120,
    observationCount: 2,
  },
  {
    groupBy: 'PERIOD',
    datasetCode: 'DS-A',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'NET_MASS_KG',
    reporterId: 'PE',
    partnerId: null,
    productId: null,
    period: '2025-01-01',
    value: 800,
    observationCount: 1,
  },
];

describe('TradeTrendChart', () => {
  let fixture: ComponentFixture<TradeTrendChart>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradeTrendChart,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en' },
        }),
      ],
    })
      .overrideComponent(TradeTrendChart, {
        remove: { imports: [EChartsCanvas] },
        add: { imports: [EChartsCanvasStub] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(TradeTrendChart);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    document.documentElement.removeAttribute('lang');
  });

  it('keeps dates ordered and does not mix annual mass with monthly export value', () => {
    const seriesKey = aggregateSeriesFor(aggregates)[0]!.key;
    expect(trendPointsForSeries(aggregates, seriesKey)).toEqual([
      { period: '2025-01-01', value: 120 },
      { period: '2025-02-01', value: 0 },
    ]);
  });

  it('shows a real empty state before any aggregate data is available', () => {
    expect(fixture.nativeElement.textContent).toContain(
      'No time-series observations match this query.',
    );
    expect(fixture.nativeElement.querySelector('app-echarts-canvas')).toBeNull();
  });

  it('renders the series picker and chart host when period aggregates arrive', () => {
    fixture.componentRef.setInput('response', {
      content: aggregates,
      truncated: false,
      limit: 500,
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Trade over time');
    expect(fixture.nativeElement.querySelector('app-trade-series-picker')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-echarts-canvas')).not.toBeNull();
  });

  it('rebuilds the chart with the current design token when the theme changes', () => {
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      () =>
        ({
          getPropertyValue: (name: string) => {
            if (name === '--tl-primary') {
              return document.documentElement.getAttribute('data-theme') === 'dark'
                ? '#64d8cf'
                : '#00696d';
            }
            return '#14213a';
          },
        }) as CSSStyleDeclaration,
    );
    fixture.componentRef.setInput('response', { content: aggregates, truncated: false, limit: 500 });
    fixture.detectChanges();
    const canvas = fixture.debugElement.query(By.directive(EChartsCanvasStub))
      .componentInstance as EChartsCanvasStub;
    expect((canvas.options['color'] as readonly string[])[0]).toBe('#00696d');

    TestBed.inject(ThemeService).setTheme('dark');
    fixture.detectChanges();
    expect((canvas.options['color'] as readonly string[])[0]).toBe('#64d8cf');
  });
});
