import { Component, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Product } from '../../../product/models/product';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { aggregateSeriesFor } from '../../models/aggregate-series';
import { EChartsCanvas } from '../echarts-canvas/echarts-canvas';
import { ProductBreakdown, productRowsForSeries } from './product-breakdown';

@Component({ selector: 'app-echarts-canvas', template: '<div data-chart></div>' })
class EChartsCanvasStub {
  @Input() ariaLabel = '';
  @Input() options: EChartsCoreOption = {};
}

const products: Product[] = [
  { id: '0901', name: 'Coffee', description: 'Coffee products' },
  { id: '1001', name: 'Wheat', description: 'Wheat products' },
];
const aggregates: TradeAggregate[] = [
  {
    groupBy: 'PRODUCT',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: 'PE',
    partnerId: null,
    productId: '0901',
    period: null,
    value: 100,
    observationCount: 2,
  },
  {
    groupBy: 'PRODUCT',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: 'PE',
    partnerId: null,
    productId: '1001',
    period: null,
    value: 80,
    observationCount: 1,
  },
  {
    groupBy: 'PRODUCT',
    datasetCode: 'DS-A',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'NET_MASS_KG',
    reporterId: 'PE',
    partnerId: null,
    productId: '0901',
    period: null,
    value: 900,
    observationCount: 1,
  },
];

describe('ProductBreakdown', () => {
  let fixture: ComponentFixture<ProductBreakdown>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProductBreakdown,
        TranslocoTestingModule.forRoot({
          langs: { en: english, es: spanish },
          preloadLangs: true,
          translocoConfig: { availableLangs: ['en', 'es'], defaultLang: 'en', fallbackLang: 'en' },
        }),
      ],
    })
      .overrideComponent(ProductBreakdown, {
        remove: { imports: [EChartsCanvas] },
        add: { imports: [EChartsCanvasStub] },
      })
      .compileComponents();
    fixture = TestBed.createComponent(ProductBreakdown);
    fixture.componentRef.setInput('products', products);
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

  it('keeps HS codes as strings and excludes records with incompatible frequency or indicator', () => {
    const seriesKey = aggregateSeriesFor(aggregates)[0]!.key;
    expect(productRowsForSeries(aggregates, seriesKey).map((row) => row.productId)).toEqual([
      '0901',
      '1001',
    ]);
  });

  it('uses product names and codes and emits the selected product identifier', () => {
    fixture.componentRef.setInput('selectedProductId', '');
    fixture.detectChanges();
    const selected = vi.fn<(id: string) => void>();
    fixture.componentInstance.productSelected.subscribe(selected);
    const labels = fixture.nativeElement.querySelectorAll('label') as NodeListOf<HTMLLabelElement>;
    const selectLabel = Array.from(labels).find((label) =>
      label.textContent?.includes('Filter by a product'),
    );
    const select = selectLabel?.querySelector('select') as HTMLSelectElement;

    expect(Array.from(select.options, (option) => option.textContent?.trim())).toEqual([
      'All products',
      'Coffee (0901)',
      'Wheat (1001)',
    ]);
    select.value = '0901';
    select.dispatchEvent(new Event('change', { bubbles: true }));

    expect(selected).toHaveBeenCalledExactlyOnceWith('0901');
  });

  it('renders the product ranking without fabricating a total or share percentage', () => {
    expect(fixture.nativeElement.textContent).toContain('Product trade by group');
    expect(fixture.nativeElement.querySelector('app-echarts-canvas')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('%');
  });
});
