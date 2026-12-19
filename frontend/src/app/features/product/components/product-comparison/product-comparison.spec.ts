import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import type { Product } from '../../models/product';
import type { ProductComparisonAggregates } from '../../services/product-explorer.facade';
import { ProductComparison } from './product-comparison';

describe('ProductComparison', () => {
  const products: Product[] = [
    { id: '090111', name: 'Coffee, not roasted', description: 'Coffee beans' },
    { id: '090210', name: 'Green tea', description: 'Tea in immediate packings' },
  ];
  const countries: Country[] = [
    { id: 'DE', name: 'Germany', description: 'Federal Republic of Germany' },
  ];
  const leftResponse: TradeAggregateResponse = {
    content: [{
      groupBy: 'PARTNER', datasetCode: 'DS-045409', frequency: 'A', flow: '1',
      indicator: 'VALUE_IN_EUROS', reporterId: null, partnerId: 'DE', productId: null,
      period: null, value: 100, observationCount: 2,
    }],
    truncated: false,
    limit: 100,
  };
  const rightResponse: TradeAggregateResponse = {
    content: [{ ...leftResponse.content[0]!, value: 75, observationCount: 1 }],
    truncated: false,
    limit: 100,
  };
  const comparison: ProductComparisonAggregates = {
    productIds: ['090111', '090210'],
    responses: [leftResponse, rightResponse],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProductComparison,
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
    }).compileComponents();
  });

  function createComparison(data: ProductComparisonAggregates | null = null) {
    const fixture = TestBed.createComponent(ProductComparison);
    fixture.componentRef.setInput('comparison', data);
    fixture.componentRef.setInput('products', products);
    fixture.componentRef.setInput('countries', countries);
    fixture.detectChanges();
    return fixture;
  }

  it('aligns values only when partner and series metadata match', () => {
    const fixture = createComparison(comparison);
    const rows = Array.from(fixture.nativeElement.querySelectorAll('tbody tr')) as HTMLTableRowElement[];
    expect(rows).toHaveLength(1);
    expect(rows[0]?.textContent).toContain('Germany');
    expect(rows[0]?.textContent).toContain('VALUE_IN_EUROS');
    expect(rows[0]?.textContent).toContain('100');
    expect(rows[0]?.textContent).toContain('75');
    expect(fixture.nativeElement.textContent).toContain('Coffee, not roasted (090111)');
    expect(fixture.nativeElement.textContent).toContain('Green tea (090210)');
    fixture.destroy();
  });

  it('keeps values with different flow codes in separate rows', () => {
    const withTwoFlows: ProductComparisonAggregates = {
      ...comparison,
      responses: [
        { ...leftResponse, content: [...leftResponse.content, { ...leftResponse.content[0]!, flow: '2' }] },
        rightResponse,
      ],
    };
    const fixture = createComparison(withTwoFlows);
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(2);
    fixture.destroy();
  });

  it('keeps different datasets, frequencies, and indicators in separate rows', () => {
    const additionalSeries = [
      { ...leftResponse.content[0]!, datasetCode: 'ANOTHER_DATASET' },
      { ...leftResponse.content[0]!, frequency: 'M' },
      { ...leftResponse.content[0]!, indicator: 'QUANTITY_IN_KG' },
    ];
    const fixture = createComparison({
      ...comparison,
      responses: [
        { ...leftResponse, content: [...leftResponse.content, ...additionalSeries] },
        rightResponse,
      ],
    });
    expect(fixture.nativeElement.querySelectorAll('tbody tr')).toHaveLength(4);
    fixture.destroy();
  });

  it('shows missing records as a dash instead of zero', () => {
    const oneSided: ProductComparisonAggregates = {
      ...comparison,
      responses: [leftResponse, { ...rightResponse, content: [] }],
    };
    const fixture = createComparison(oneSided);
    const cells = Array.from(fixture.nativeElement.querySelectorAll('tbody tr td')) as HTMLTableCellElement[];
    expect(cells[2]?.textContent?.trim()).toBe('—');
    expect(cells[2]?.querySelector('[aria-label]')?.getAttribute('aria-label')).toBe('No matching records');
    fixture.destroy();
  });

  it('discloses truncation if either aggregate result is incomplete', () => {
    const fixture = createComparison({
      ...comparison,
      responses: [leftResponse, { ...rightResponse, truncated: true }],
    });
    expect(fixture.nativeElement.textContent).toContain('One or both result sets were truncated');
    fixture.destroy();
  });

  it('offers retry on error and has an explicit unrequested state', () => {
    const emptyFixture = createComparison();
    expect(emptyFixture.nativeElement.textContent).toContain('No product comparison has been requested.');
    emptyFixture.destroy();

    const errorFixture = TestBed.createComponent(ProductComparison);
    errorFixture.componentRef.setInput('hasError', true);
    errorFixture.detectChanges();
    let retried = false;
    errorFixture.componentInstance.retry.subscribe(() => (retried = true));
    expect(errorFixture.nativeElement.textContent).toContain('Product comparison could not be loaded.');
    (errorFixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retried).toBe(true);
    errorFixture.destroy();
  });

  it('translates its not-requested state into Spanish', () => {
    const fixture = createComparison();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aún no se ha solicitado una comparación de productos.');
    fixture.destroy();
  });
});
