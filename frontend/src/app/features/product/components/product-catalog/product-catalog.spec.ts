import { TestBed } from '@angular/core/testing';
import { TranslocoService, TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Product } from '../../models/product';
import { ProductCatalog } from './product-catalog';

describe('ProductCatalog', () => {
  const products: Product[] = [
    { id: '090111', name: 'Coffee beans', description: 'Unroasted coffee with caffeine.' },
    { id: '090210', name: 'Green tea', description: 'Green tea, not fermented.' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ProductCatalog,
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

  function createCatalog(inputs: {
    products?: readonly Product[];
    selectedId?: string | null;
    loading?: boolean;
    hasError?: boolean;
  } = {}) {
    const fixture = TestBed.createComponent(ProductCatalog);
    fixture.componentRef.setInput('products', inputs.products ?? products);
    fixture.componentRef.setInput('selectedId', inputs.selectedId ?? null);
    fixture.componentRef.setInput('loading', inputs.loading ?? false);
    fixture.componentRef.setInput('hasError', inputs.hasError ?? false);
    fixture.detectChanges();
    return fixture;
  }

  it('lists products with descriptions and preserves string codes with leading zeros', () => {
    const fixture = createCatalog();
    const rows = Array.from(fixture.nativeElement.querySelectorAll('li')) as HTMLLIElement[];
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toContain('090111');
    expect(rows[0]?.textContent).toContain('Coffee beans');
    expect(rows[0]?.textContent).toContain('Unroasted coffee with caffeine.');
    expect(rows[1]?.textContent).toContain('090210');
    fixture.destroy();
  });

  it('marks a selected product and emits its original code unchanged', () => {
    const fixture = createCatalog({ selectedId: '090111' });
    const selected: Product[] = [];
    fixture.componentInstance.productSelected.subscribe((product) => selected.push(product));
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    const coffee = buttons.find((button) => button.textContent?.includes('Coffee beans'))!;
    expect(coffee.getAttribute('aria-pressed')).toBe('true');
    coffee.click();
    expect(selected).toEqual([products[0]]);
    expect(selected[0]?.id).toBe('090111');
    fixture.destroy();
  });

  it('shows loading and empty states', () => {
    const loadingFixture = createCatalog({ products: [], loading: true });
    expect(loadingFixture.nativeElement.querySelector('[role="status"]')?.textContent).toContain('Loading products');
    loadingFixture.destroy();

    const emptyFixture = createCatalog({ products: [] });
    expect(emptyFixture.nativeElement.textContent).toContain('No products are available.');
    emptyFixture.destroy();
  });

  it('renders the large catalog in pages of 20 without dropping products', () => {
    const manyProducts = Array.from({ length: 45 }, (_, index) => ({
      id: `${String(index).padStart(6, '0')}`,
      name: `Product ${String(index).padStart(2, '0')}`,
      description: `Description ${index}`,
    }));
    const fixture = createCatalog({ products: manyProducts });
    expect(fixture.nativeElement.querySelectorAll('li')).toHaveLength(20);
    expect(fixture.nativeElement.textContent).toContain('1 of 3');

    (fixture.nativeElement.querySelector('[aria-label="Next"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('li')).toHaveLength(20);
    expect(fixture.nativeElement.textContent).toContain('2 of 3');

    (fixture.nativeElement.querySelector('[aria-label="Next"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('li')).toHaveLength(5);
    expect(fixture.nativeElement.textContent).toContain('3 of 3');
    expect(fixture.nativeElement.textContent).toContain('Product 44');
    fixture.destroy();
  });

  it('offers retry after an API error', () => {
    const fixture = createCatalog({ products: [], hasError: true });
    let retried = false;
    fixture.componentInstance.retry.subscribe(() => (retried = true));
    expect(fixture.nativeElement.textContent).toContain('Product information could not be loaded.');
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(retried).toBe(true);
    fixture.destroy();
  });

  it('translates its title into Spanish', () => {
    const fixture = createCatalog();
    TestBed.inject(TranslocoService).setActiveLang('es');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Catálogo de productos');
    fixture.destroy();
  });
});
