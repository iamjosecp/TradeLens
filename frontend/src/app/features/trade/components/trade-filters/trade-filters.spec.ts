import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { Product } from '../../../product/models/product';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';
import { TradeFilters } from './trade-filters';

describe('TradeFilters', () => {
  const countries: Country[] = [
    { id: 'DE', name: 'Germany', description: 'Federal Republic of Germany' },
    { id: 'PE', name: 'Peru', description: 'Republic of Peru' },
  ];
  const products: Product[] = [
    { id: '0901', name: 'Coffee', description: 'Coffee products' },
    { id: '0804', name: 'Dates', description: 'Dates and figs' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        TradeFilters,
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

  function createFilters(filters: TradeObservationFilter = {}) {
    const fixture = TestBed.createComponent(TradeFilters);
    fixture.componentRef.setInput('countries', countries);
    fixture.componentRef.setInput('products', products);
    fixture.componentRef.setInput('filters', filters);
    fixture.detectChanges();
    return fixture;
  }

  function typeInto(
    fixture: ReturnType<typeof createFilters>,
    id: string,
    value: string,
  ): HTMLInputElement {
    const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    return input;
  }

  function selectSearchOption(
    fixture: ReturnType<typeof createFilters>,
    inputId: string,
    query: string,
  ): void {
    typeInto(fixture, inputId, query);
    const option = fixture.nativeElement.querySelector(`#${inputId}-option-0`) as HTMLButtonElement;
    option.click();
    fixture.detectChanges();
  }

  it('renders distinct accessible selectors for reporter, partner, and product', () => {
    const fixture = createFilters();
    const ids = ['trade-reporter-search', 'trade-partner-search', 'trade-product-search'];

    for (const id of ids) {
      const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
      expect(input.getAttribute('aria-controls')).toBe(`${id}-listbox`);
      expect(fixture.nativeElement.querySelector(`label[for="${id}"]`)).not.toBeNull();
    }
    expect(new Set(ids).size).toBe(3);
    fixture.destroy();
  });

  it('keeps form controls shrinkable inside a narrow desktop filter column', () => {
    const fixture = createFilters();
    const ids = [
      'trade-reporter-search',
      'trade-partner-search',
      'trade-product-search',
      'trade-dataset-code',
      'trade-flow-code',
      'trade-frequency-code',
      'trade-indicator-code',
      'trade-from-date',
      'trade-to-date',
      'trade-min-value',
      'trade-max-value',
    ];

    for (const id of ids) {
      const input = fixture.nativeElement.querySelector(`#${id}`) as HTMLInputElement;
      expect(input.classList.contains('min-w-0'), `${id} must be allowed to shrink`).toBe(true);
      expect(input.classList.contains('w-full'), `${id} must fill its grid cell`).toBe(true);
    }
    fixture.destroy();
  });

  it('applies supported filters, trims codes, and preserves zero and leading-zero product codes', () => {
    const fixture = createFilters();
    const applied: TradeObservationFilter[] = [];
    fixture.componentInstance.filtersApplied.subscribe((filters) => applied.push(filters));

    selectSearchOption(fixture, 'trade-reporter-search', 'Peru');
    selectSearchOption(fixture, 'trade-partner-search', 'Germany');
    selectSearchOption(fixture, 'trade-product-search', '0901');
    typeInto(fixture, 'trade-dataset-code', '  eurostat-comext  ');
    typeInto(fixture, 'trade-flow-code', '  EXP  ');
    typeInto(fixture, 'trade-frequency-code', '  A  ');
    typeInto(fixture, 'trade-indicator-code', '  VALUE_EUR  ');
    typeInto(fixture, 'trade-from-date', '2024-01-01');
    typeInto(fixture, 'trade-to-date', '2024-12-31');
    typeInto(fixture, 'trade-min-value', '0');
    typeInto(fixture, 'trade-max-value', '250.75');

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();

    expect(applied).toEqual([
      {
        reporterId: 'PE',
        partnerId: 'DE',
        productId: '0901',
        datasetCode: 'eurostat-comext',
        flow: 'EXP',
        frequency: 'A',
        indicator: 'VALUE_EUR',
        from: '2024-01-01',
        to: '2024-12-31',
        minValue: 0,
        maxValue: 250.75,
      },
    ]);
    fixture.destroy();
  });

  it('omits empty optional filters', () => {
    const fixture = createFilters();
    const applied: TradeObservationFilter[] = [];
    fixture.componentInstance.filtersApplied.subscribe((filters) => applied.push(filters));

    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();

    expect(applied).toEqual([{}]);
    fixture.destroy();
  });

  it('initializes the controls from current filters, including zero and selected IDs', () => {
    const fixture = createFilters({
      reporterId: 'PE',
      productId: '0901',
      flow: 'EXP',
      minValue: 0,
    });

    expect(
      (fixture.nativeElement.querySelector('#trade-reporter-search') as HTMLInputElement).value,
    ).toBe('Peru');
    expect(
      (fixture.nativeElement.querySelector('#trade-product-search') as HTMLInputElement).value,
    ).toBe('0901 · Coffee');
    expect(
      (fixture.nativeElement.querySelector('#trade-flow-code') as HTMLInputElement).value,
    ).toBe('EXP');
    expect(
      (fixture.nativeElement.querySelector('#trade-min-value') as HTMLInputElement).value,
    ).toBe('0');
    fixture.destroy();
  });

  it('rejects reversed dates and prevents submitting the invalid query', () => {
    const fixture = createFilters();
    const applied: TradeObservationFilter[] = [];
    fixture.componentInstance.filtersApplied.subscribe((filters) => applied.push(filters));
    typeInto(fixture, 'trade-from-date', '2025-03-01');
    typeInto(fixture, 'trade-to-date', '2025-02-01');

    const submit = fixture.nativeElement.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain(
      'The start date must not be after the end date.',
    );
    expect(
      (fixture.nativeElement.querySelector('#trade-from-date') as HTMLInputElement).getAttribute(
        'aria-invalid',
      ),
    ).toBe('true');
    fixture.nativeElement
      .querySelector('form')
      ?.dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    expect(applied).toEqual([]);
    fixture.destroy();
  });

  it('rejects reversed value bounds and explains the indicator unit', () => {
    const fixture = createFilters();
    const applied: TradeObservationFilter[] = [];
    fixture.componentInstance.filtersApplied.subscribe((filters) => applied.push(filters));
    typeInto(fixture, 'trade-min-value', '10');
    typeInto(fixture, 'trade-max-value', '5');

    expect(fixture.nativeElement.querySelector('button[type="submit"]').disabled).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('minimum does not exceed the maximum.');
    expect(fixture.nativeElement.textContent).toContain(
      "Bounds use the selected indicator's stored unit.",
    );
    expect(
      (fixture.nativeElement.querySelector('#trade-min-value') as HTMLInputElement).getAttribute(
        'aria-invalid',
      ),
    ).toBe('true');
    expect(applied).toEqual([]);
    fixture.destroy();
  });

  it('resets selectors and emits a reset event', () => {
    const fixture = createFilters();
    const resets: undefined[] = [];
    fixture.componentInstance.filtersReset.subscribe(() => resets.push(undefined));
    selectSearchOption(fixture, 'trade-reporter-search', 'Peru');
    typeInto(fixture, 'trade-flow-code', 'EXP');

    (
      fixture.nativeElement.querySelector('footer button[type="button"]') as HTMLButtonElement
    ).click();
    fixture.detectChanges();

    expect(resets).toHaveLength(1);
    expect(
      (fixture.nativeElement.querySelector('#trade-reporter-search') as HTMLInputElement).value,
    ).toBe('');
    expect(
      (fixture.nativeElement.querySelector('#trade-flow-code') as HTMLInputElement).value,
    ).toBe('');
    fixture.destroy();
  });
});
