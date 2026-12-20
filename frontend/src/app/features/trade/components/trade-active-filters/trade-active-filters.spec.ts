import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { Product } from '../../../product/models/product';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';
import { TradeActiveFilters } from './trade-active-filters';

describe('TradeActiveFilters', () => {
  const countries: Country[] = [{ id: 'PE', name: 'Peru', description: 'Republic of Peru' }];
  const products: Product[] = [{ id: '0901', name: 'Coffee', description: 'Coffee products' }];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradeActiveFilters,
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

  function createComponent(filters: TradeObservationFilter = {}) {
    const fixture = TestBed.createComponent(TradeActiveFilters);
    fixture.componentRef.setInput('filters', filters);
    fixture.componentRef.setInput('countries', countries);
    fixture.componentRef.setInput('products', products);
    fixture.detectChanges();
    return fixture;
  }

  it('renders nothing when the query has no active filters', () => {
    const fixture = createComponent();
    expect(fixture.nativeElement.querySelector('section')).toBeNull();
    fixture.destroy();
  });

  it('shows known country and product names alongside their stable codes', () => {
    const fixture = createComponent({ reporterId: 'PE', partnerId: 'ZZ', productId: '0901' });
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Peru (PE)');
    expect(text).toContain('ZZ');
    expect(text).toContain('0901 · Coffee');
    expect(text).toContain('3');
    fixture.destroy();
  });

  it('lists every active criterion and includes zero as a real value', () => {
    const filters: TradeObservationFilter = {
      datasetCode: 'dataset-A',
      flow: 'EXP',
      frequency: 'A',
      indicator: 'VALUE_EUR',
      from: '2024-01-01',
      to: '2024-12-31',
      minValue: 0,
      maxValue: 100,
    };
    const fixture = createComponent(filters);

    expect(fixture.nativeElement.querySelectorAll('li')).toHaveLength(8);
    expect(fixture.nativeElement.textContent).toContain('0');
    expect(fixture.nativeElement.textContent).toContain('2024-01-01');
    expect(fixture.nativeElement.textContent).toContain('VALUE_EUR');
    fixture.destroy();
  });

  it('emits the exact filter key when an individual criterion is removed', () => {
    const fixture = createComponent({ reporterId: 'PE', minValue: 0 });
    const removed: string[] = [];
    fixture.componentInstance.filterRemoved.subscribe((key) => removed.push(key));
    const removeButtons = fixture.nativeElement.querySelectorAll(
      'li button',
    ) as NodeListOf<HTMLButtonElement>;

    expect(removeButtons[0]?.getAttribute('aria-labelledby')).toBe(
      'active-filter-reporterId-label active-filter-reporterId-value',
    );
    removeButtons[1]?.click();

    expect(removed).toEqual(['minValue']);
    fixture.destroy();
  });

  it('emits a single clear-all event', () => {
    const fixture = createComponent({ flow: 'EXP' });
    const cleared: undefined[] = [];
    fixture.componentInstance.filtersCleared.subscribe(() => cleared.push(undefined));

    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();

    expect(cleared).toHaveLength(1);
    fixture.destroy();
  });
});
