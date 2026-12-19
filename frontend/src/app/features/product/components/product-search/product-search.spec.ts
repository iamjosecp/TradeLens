import { TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Product } from '../../models/product';
import { ProductSearch } from './product-search';

describe('ProductSearch', () => {
  const products: Product[] = [
    { id: '090111', name: 'Coffee beans', description: 'Unroasted coffee with caffeine.' },
    { id: '090210', name: 'Green tea', description: 'Green tea, not fermented.' },
    { id: '123456', name: 'Café filters', description: 'Paper filters for coffee.' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProductSearch,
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

  function createSearch(
    selectedId: string | null = null,
    inputId = 'product-search',
    labelKey = 'products.search.label',
  ) {
    const fixture = TestBed.createComponent(ProductSearch);
    fixture.componentRef.setInput('products', products);
    fixture.componentRef.setInput('selectedId', selectedId);
    fixture.componentRef.setInput('inputId', inputId);
    fixture.componentRef.setInput('labelKey', labelKey);
    fixture.detectChanges();
    fixture.componentInstance.productSelected.subscribe((product) =>
      fixture.componentRef.setInput('selectedId', product?.id ?? null),
    );
    return { fixture, input: fixture.nativeElement.querySelector('input') as HTMLInputElement };
  }

  it('shows an accessible product search control', () => {
    const { fixture, input } = createSearch();
    expect(fixture.nativeElement.textContent).toContain('Search products');
    expect(input.getAttribute('role')).toBe('combobox');
    fixture.destroy();
  });

  it('supports independent accessible IDs and displays an externally selected product', () => {
    const { fixture, input } = createSearch('090111', 'comparison-product-first', 'products.comparison.firstProduct');
    expect(input.id).toBe('comparison-product-first');
    expect(input.getAttribute('aria-controls')).toBe('comparison-product-first-listbox');
    expect(input.value).toBe('090111 · Coffee beans');
    expect(fixture.nativeElement.textContent).toContain('First product');
    input.focus();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="option"]')?.id).toBe('comparison-product-first-option-0');
    fixture.destroy();
  });

  it('searches names without case or accent sensitivity', () => {
    const { fixture, input } = createSearch();
    input.value = 'CAFÉ';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const options = Array.from(fixture.nativeElement.querySelectorAll('[role="option"]')) as HTMLButtonElement[];
    expect(options).toHaveLength(1);
    expect(options[0]?.textContent).toContain('Café filters');
    fixture.destroy();
  });

  it('searches product descriptions', () => {
    const { fixture, input } = createSearch();
    input.value = 'fermented';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const options = Array.from(fixture.nativeElement.querySelectorAll('[role="option"]')) as HTMLButtonElement[];
    expect(options).toHaveLength(1);
    expect(options[0]?.textContent).toContain('Green tea');
    fixture.destroy();
  });

  it('matches codes and preserves leading zeros as text', () => {
    const { fixture, input } = createSearch('090111');
    input.focus();
    fixture.detectChanges();
    const selectedOption = fixture.nativeElement.querySelector('[role="option"]') as HTMLButtonElement;
    expect(selectedOption.getAttribute('aria-selected')).toBe('true');

    input.value = '090111';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const option = fixture.nativeElement.querySelector('[role="option"]') as HTMLButtonElement;
    expect(option.textContent).toContain('090111');
    expect(typeof products[0]?.id).toBe('string');
    fixture.destroy();
  });

  it('supports ArrowDown and Enter for selection', () => {
    const { fixture, input } = createSearch();
    const selected: Array<Product | null> = [];
    fixture.componentInstance.productSelected.subscribe((product) => selected.push(product));
    input.focus();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    fixture.detectChanges();
    expect(selected).toEqual([products[1]]);
    expect(input.value).toBe('090210 · Green tea');
    fixture.destroy();
  });

  it('closes on Escape and reports no matches', () => {
    const { fixture, input } = createSearch();
    input.value = 'unknown';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No products match your search.');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(input.getAttribute('aria-expanded')).toBe('false');
    fixture.destroy();
  });

  it('clears the query and emits no selection', () => {
    const { fixture, input } = createSearch('090111');
    input.value = 'Coffee';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const selected: Array<Product | null> = [];
    fixture.componentInstance.productSelected.subscribe((product) => selected.push(product));
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(input.value).toBe('');
    expect(selected).toEqual([null]);
    fixture.destroy();
  });
});
