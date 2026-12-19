import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';

import english from '../../../../../../public/i18n/en.json';
import spanish from '../../../../../../public/i18n/es.json';
import type { Country } from '../../../country/models/country';
import type { Product } from '../../models/product';
import { ProductExplorerFacade } from '../../services/product-explorer.facade';
import { ProductPage } from './product-page';

describe('ProductPage', () => {
  const productsUrl = '/api/v1/products';
  const countriesUrl = '/api/v1/countries';
  const aggregatesUrl = '/api/v1/traders/aggregates';
  const coffee: Product = {
    id: '090111',
    name: 'Coffee, not roasted',
    description: 'Coffee beans',
  };
  const tea: Product = {
    id: '090210',
    name: 'Green tea',
    description: 'Tea in immediate packings',
  };
  const products = [coffee, tea];
  const countries: Country[] = [
    { id: 'DE', name: 'Germany', description: 'Federal Republic of Germany' },
  ];

  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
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
      providers: [
        provideRouter([{ path: 'products', component: ProductPage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushCatalog() {
    http.expectOne(productsUrl).flush(products);
    http.expectOne(countriesUrl).flush(countries);
  }

  it('loads the catalog without selecting a default product', async () => {
    const harness = await RouterTestingHarness.create('/products');
    flushCatalog();
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Products');
    expect(harness.routeNativeElement?.querySelector('app-product-overview h1')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/products');
    expect(harness.routeNativeElement?.querySelectorAll('app-product-catalog li')).toHaveLength(2);
    expect(
      Array.from(harness.routeNativeElement?.querySelectorAll('#markets h2') ?? []).map((heading) =>
        heading.textContent?.trim(),
      ),
    ).toEqual(['Compare products', 'Trade comparison by partner']);
    harness.fixture.destroy();
  });

  it('restores product and comparison codes from the URL without losing leading zeros', async () => {
    const harness = await RouterTestingHarness.create(
      '/products?product=090111&compare=090111,090210',
    );
    http.expectOne(productsUrl).flush(products);
    http.expectOne(countriesUrl).flush(countries);
    http.expectOne(`${productsUrl}/090111`).flush(coffee);
    await harness.fixture.whenStable();
    harness.detectChanges();

    const facade = TestBed.inject(ProductExplorerFacade);
    expect(facade.selectedProductId()).toBe('090111');
    expect(facade.selectedProduct()?.id).toBe('090111');
    expect(facade.comparisonProductIds()).toEqual(['090111', '090210']);
    const firstSearch = harness.routeNativeElement?.querySelector(
      '#product-comparison-search-first',
    ) as HTMLInputElement;
    const secondSearch = harness.routeNativeElement?.querySelector(
      '#product-comparison-search-second',
    ) as HTMLInputElement;
    expect(firstSearch.value).toBe('090111 · Coffee, not roasted');
    expect(secondSearch.value).toBe('090210 · Green tea');
    harness.fixture.destroy();
  });

  it('loads chart and map aggregates with the selected product and date range', async () => {
    const harness = await RouterTestingHarness.create('/products?product=090111');
    http.expectOne(productsUrl).flush(products);
    http.expectOne(countriesUrl).flush(countries);
    http.expectOne(`${productsUrl}/090111`).flush(coffee);
    await harness.fixture.whenStable();
    harness.detectChanges();

    const dates = Array.from(
      harness.routeNativeElement?.querySelectorAll(
        'app-product-trade-analysis input[type="date"]',
      ) ?? [],
    ) as HTMLInputElement[];
    dates[0]!.value = '2024-01-01';
    dates[0]!.dispatchEvent(new Event('change', { bubbles: true }));
    dates[1]!.value = '2024-12-31';
    dates[1]!.dispatchEvent(new Event('change', { bubbles: true }));
    harness.detectChanges();
    (
      harness.routeNativeElement?.querySelector(
        'app-product-trade-analysis button',
      ) as HTMLButtonElement
    ).click();

    const requests = http.match((candidate) => candidate.url === aggregatesUrl);
    expect(requests.map((request) => request.request.params.get('groupBy'))).toEqual([
      'PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP',
    ]);
    for (const request of requests) {
      expect(request.request.params.get('productId')).toBe('090111');
      expect(request.request.params.get('from')).toBe('2024-01-01');
      expect(request.request.params.get('to')).toBe('2024-12-31');
      expect(request.request.params.get('limit')).toBe('500');
      request.flush({ content: [], truncated: false, limit: 500 });
    }
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain(
      'No grouped trade observations are available',
    );
    harness.fixture.destroy();
  });

  it('compares two products through bounded partner aggregates', async () => {
    const harness = await RouterTestingHarness.create('/products');
    flushCatalog();
    harness.detectChanges();
    const chooseComparisonProduct = async (inputId: string, code: string) => {
      const input = harness.routeNativeElement?.querySelector(`#${inputId}`) as HTMLInputElement;
      input.value = code;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      harness.detectChanges();
      const option = harness.routeNativeElement?.querySelector(
        `#${inputId}-listbox [role="option"]`,
      ) as HTMLButtonElement;
      option.click();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    await chooseComparisonProduct('product-comparison-search-first', '090111');
    await chooseComparisonProduct('product-comparison-search-second', '090210');
    await harness.fixture.whenStable();
    harness.detectChanges();

    const button = Array.from(
      harness.routeNativeElement?.querySelectorAll('#markets button') ?? [],
    ).find((element) => element.textContent?.includes('Compare data')) as HTMLButtonElement;
    button.click();
    const requests = http.match((request) => request.url === aggregatesUrl);
    expect(requests).toHaveLength(2);
    expect(requests.map((request) => request.request.params.get('productId'))).toEqual([
      '090111',
      '090210',
    ]);
    expect(requests.every((request) => request.request.params.get('groupBy') === 'PARTNER')).toBe(
      true,
    );
    for (const request of requests) request.flush({ content: [], truncated: false, limit: 100 });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain(
      'No trade groups are available to compare.',
    );
    expect(TestBed.inject(Router).url).toContain('compare=090111,090210');
    harness.fixture.destroy();
  });
});
