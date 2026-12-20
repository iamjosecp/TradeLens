import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { aggregateSeriesFor } from '../../models/aggregate-series';
import { EChartsCanvas } from '../echarts-canvas/echarts-canvas';
import { TopPartners, partnerRowsForSeries } from './top-partners';

@Component({ selector: 'app-echarts-canvas', template: '<div data-chart></div>' })
class EChartsCanvasStub {
  @Input() ariaLabel = '';
  @Input() options: EChartsCoreOption = {};
}

const countries: Country[] = [
  { id: 'DE', name: 'Germany', description: 'Federal Republic of Germany' },
  { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
];
const aggregates: TradeAggregate[] = [
  {
    groupBy: 'PARTNER',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: null,
    partnerId: 'DE',
    productId: null,
    period: null,
    value: 100,
    observationCount: 2,
  },
  {
    groupBy: 'PARTNER',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: null,
    partnerId: 'PE',
    productId: null,
    period: null,
    value: 80,
    observationCount: 1,
  },
  {
    groupBy: 'PARTNER',
    datasetCode: 'DS-A',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'NET_MASS_KG',
    reporterId: null,
    partnerId: 'DE',
    productId: null,
    period: null,
    value: 900,
    observationCount: 1,
  },
];

describe('TopPartners', () => {
  let fixture: ComponentFixture<TopPartners>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TopPartners,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en' },
        }),
      ],
    })
      .overrideComponent(TopPartners, {
        remove: { imports: [EChartsCanvas] },
        add: { imports: [EChartsCanvasStub] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(TopPartners);
    fixture.componentRef.setInput('countries', countries);
    fixture.componentRef.setInput('response', {
      content: aggregates,
      truncated: false,
      limit: 500,
    });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    document.documentElement.removeAttribute('lang');
  });

  it('keeps only partners matching the selected dataset, frequency, flow, and indicator', () => {
    const seriesKey = aggregateSeriesFor(aggregates)[0]!.key;
    expect(partnerRowsForSeries(aggregates, seriesKey).map((row) => row.partnerId)).toEqual([
      'DE',
      'PE',
    ]);
  });

  it('uses country names in the selector and emits the chosen country identifier', () => {
    fixture.componentRef.setInput('selectedPartnerId', '');
    fixture.detectChanges();
    const selected = vi.fn<(id: string) => void>();
    fixture.componentInstance.partnerSelected.subscribe(selected);
    const labels = fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>;
    const partnerLabel = Array.from(labels).find((label) =>
      label.textContent?.includes('Filter by a partner'),
    );
    const select = partnerLabel?.querySelector('select') as HTMLSelectElement;
    expect(Array.from(select.options, (option) => option.textContent?.trim())).toEqual([
      'All partners',
      'Germany',
      'Peru',
    ]);

    select.value = 'PE';
    select.dispatchEvent(new Event('change', { bubbles: true }));

    expect(selected).toHaveBeenCalledExactlyOnceWith('PE');
  });

  it('renders the ranked bar chart after selecting a compatible series', () => {
    expect(fixture.nativeElement.textContent).toContain('Top trading partners');
    expect(fixture.nativeElement.querySelector('app-echarts-canvas')).not.toBeNull();
  });
});
