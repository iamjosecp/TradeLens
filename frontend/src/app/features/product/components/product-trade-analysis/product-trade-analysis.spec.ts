import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { TradeAggregateSet } from '../../../trade/models/trade-aggregate-set';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import { ProductTradeAnalysis } from './product-trade-analysis';

describe('ProductTradeAnalysis', () => {
  const analysis: TradeAggregateSet = {
    periods: { content: [], truncated: false, limit: 500 },
    partners: { content: [], truncated: false, limit: 500 },
    products: { content: [], truncated: false, limit: 500 },
    relationships: { content: [], truncated: false, limit: 500 },
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProductTradeAnalysis,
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

  it('submits only the chosen date filters', () => {
    const fixture = TestBed.createComponent(ProductTradeAnalysis);
    fixture.componentRef.setInput('analysis', analysis);
    fixture.detectChanges();
    const filters: TradeObservationFilter[] = [];
    fixture.componentInstance.load.subscribe((value) => filters.push(value));
    const dates = Array.from(fixture.nativeElement.querySelectorAll('input[type="date"]')) as HTMLInputElement[];
    dates[0]!.value = '2024-01-01';
    dates[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    dates[1]!.value = '2024-12-31';
    dates[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(filters).toEqual([{ from: '2024-01-01', to: '2024-12-31' }]);
    fixture.destroy();
  });

  it('blocks an invalid range before emitting a request', () => {
    const fixture = TestBed.createComponent(ProductTradeAnalysis);
    fixture.detectChanges();
    const filters: TradeObservationFilter[] = [];
    fixture.componentInstance.load.subscribe((value) => filters.push(value));
    const dates = Array.from(fixture.nativeElement.querySelectorAll('input[type="date"]')) as HTMLInputElement[];
    dates[0]!.value = '2025-02-01';
    dates[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    dates[1]!.value = '2025-01-01';
    dates[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('button') as HTMLButtonElement).disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('The start date must not be after the end date.');
    expect(filters).toEqual([]);
    fixture.destroy();
  });

  it('shows the shared visualization empty state', () => {
    const fixture = TestBed.createComponent(ProductTradeAnalysis);
    fixture.componentRef.setInput('analysis', analysis);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No grouped trade observations are available');
    fixture.destroy();
  });

  it('translates its filter heading into Spanish', () => {
    const fixture = TestBed.createComponent(ProductTradeAnalysis);
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Análisis comercial del producto');
    fixture.destroy();
  });
});
