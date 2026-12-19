import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import type { Product } from '../models/product';
import { ProductExplorerFacade } from './product-explorer.facade';

describe('ProductExplorerFacade', () => {
  const productsUrl = '/api/v1/products';
  const aggregatesUrl = '/api/v1/traders/aggregates';
  const coffee: Product = { id: '090111', name: 'Coffee', description: 'Unroasted coffee beans.' };
  const tea: Product = { id: '090210', name: 'Tea', description: 'Green tea.' };

  let facade: ProductExplorerFacade;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    facade = TestBed.inject(ProductExplorerFacade);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('starts with an empty product catalog and no selection', () => {
    expect(facade).toBeInstanceOf(ProductExplorerFacade);
    expect(facade.products()).toEqual([]);
    expect(facade.selectedProduct()).toBeNull();
    expect(facade.hasNoProducts()).toBe(true);
  });

  it('loads the product catalog and handles an empty API response', () => {
    facade.loadProducts();
    http.expectOne({ method: 'GET', url: productsUrl }).flush([coffee, tea]);
    expect(facade.products()).toEqual([coffee, tea]);
    expect(facade.hasNoProducts()).toBe(false);

    facade.loadProducts();
    http.expectOne(productsUrl).flush([]);
    expect(facade.products()).toEqual([]);
    expect(facade.hasNoProducts()).toBe(true);
  });

  it('stores catalog errors without throwing', () => {
    facade.loadProducts();
    http.expectOne(productsUrl).flush({}, { status: 500, statusText: 'Server Error' });
    expect(facade.productsError()).toMatchObject({ status: 500 });
    expect(facade.hasNoProducts()).toBe(false);
  });

  it('loads and clears a product selection by its exact string code', () => {
    facade.selectProduct('090111');
    http.expectOne(`${productsUrl}/090111`).flush(coffee);
    expect(facade.selectedProductId()).toBe('090111');
    expect(facade.selectedProduct()).toEqual(coffee);
    facade.clearSelection();
    expect(facade.selectedProductId()).toBeNull();
    expect(facade.selectedProduct()).toBeNull();
  });

  it('requests bounded aggregates for the selected product without converting its code', () => {
    facade.selectProduct('090111');
    http.expectOne(`${productsUrl}/090111`).flush(coffee);
    expect(facade.loadTradeAggregates('PARTNER', { from: '2025-01-01', flow: '1' }, 75)).toBe(true);
    const request = http.expectOne((candidate) => candidate.url === aggregatesUrl);
    expect(request.request.params.get('productId')).toBe('090111');
    expect(request.request.params.get('from')).toBe('2025-01-01');
    expect(request.request.params.get('flow')).toBe('1');
    expect(request.request.params.get('groupBy')).toBe('PARTNER');
    expect(request.request.params.get('limit')).toBe('75');
    const response = { content: [], truncated: false, limit: 75 };
    request.flush(response);
    expect(facade.tradeAggregates()).toEqual(response);
  });

  it('does not request aggregates before selecting a product', () => {
    expect(facade.loadTradeAggregates('PARTNER')).toBe(false);
    expect(facade.loadTradeAnalysis()).toBe(false);
    http.expectNone(aggregatesUrl);
  });

  it('loads bounded chart and map aggregates while preserving the product code', () => {
    facade.selectProduct('090111');
    http.expectOne(`${productsUrl}/090111`).flush(coffee);
    expect(facade.loadTradeAnalysis({ frequency: 'A', from: '2025-01-01' }, 250)).toBe(true);
    const requests = http.match((candidate) => candidate.method === 'GET' && candidate.url === aggregatesUrl);
    expect(requests.map((request) => request.request.params.get('groupBy'))).toEqual([
      'PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP',
    ]);
    for (const request of requests) {
      expect(request.request.params.get('productId')).toBe('090111');
      expect(request.request.params.get('frequency')).toBe('A');
      expect(request.request.params.get('from')).toBe('2025-01-01');
      expect(request.request.params.get('limit')).toBe('250');
      request.flush({ content: [], truncated: false, limit: 250 });
    }
    expect(facade.tradeAnalysis()).toEqual({
      periods: { content: [], truncated: false, limit: 250 },
      partners: { content: [], truncated: false, limit: 250 },
      products: { content: [], truncated: false, limit: 250 },
      relationships: { content: [], truncated: false, limit: 250 },
    });
  });

  it('cancels stale product analysis when another filter is requested', () => {
    facade.selectProduct('090111');
    http.expectOne(`${productsUrl}/090111`).flush(coffee);
    facade.loadTradeAnalysis({ from: '2024-01-01' });
    const obsolete = http.match((candidate) => candidate.url === aggregatesUrl);
    facade.loadTradeAnalysis({ from: '2025-01-01' });
    expect(obsolete).toHaveLength(4);
    expect(obsolete.every((request) => request.cancelled)).toBe(true);
    const latest = http.match((candidate) => candidate.url === aggregatesUrl);
    expect(latest).toHaveLength(4);
    expect(latest.every((request) => request.request.params.get('from') === '2025-01-01')).toBe(true);
    for (const request of latest) request.flush({ content: [], truncated: false, limit: 500 });
  });

  it('keeps at most two unique codes for comparison', () => {
    facade.setComparisonProducts(['090111', '090111', '090210', '123456']);
    expect(facade.comparisonProductIds()).toEqual(['090111', '090210']);
  });

  it('requests two aggregates with matching filters for the selected products', () => {
    facade.setComparisonProducts(['090111', '090210']);
    expect(facade.loadComparisonAggregates('PARTNER', { frequency: 'A' }, 60)).toBe(true);
    const requests = http.match((candidate) => candidate.url === aggregatesUrl);
    expect(requests).toHaveLength(2);
    expect(requests.map((request) => request.request.params.get('productId'))).toEqual(['090111', '090210']);
    for (const request of requests) {
      expect(request.request.params.get('frequency')).toBe('A');
      expect(request.request.params.get('groupBy')).toBe('PARTNER');
      expect(request.request.params.get('limit')).toBe('60');
    }
    const left = { content: [], truncated: false, limit: 60 };
    const right = { content: [], truncated: false, limit: 60 };
    requests[0]!.flush(left);
    requests[1]!.flush(right);
    expect(facade.comparisonAggregates()).toEqual({
      productIds: ['090111', '090210'],
      responses: [left, right],
    });
  });
});
