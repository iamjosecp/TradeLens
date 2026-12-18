import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';

import type { Product } from '../models/product';
import { ProductService } from './product.service';

describe('ProductService', () => {
  const endpoint = '/api/v1/products';
  const coffee: Product = {
    id: '090111',
    name: 'Coffee Beans',
    description: 'Unroasted coffee beans with caffeine.',
  };

  let service: ProductService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => {
    expect(service).toBeInstanceOf(ProductService);
  });

  it('gets products without a filter', async () => {
    const result = firstValueFrom(service.getAll());
    http.expectOne({ method: 'GET', url: endpoint }).flush([coffee]);

    await expect(result).resolves.toEqual([coffee]);
  });

  it('sends the trimmed name filter', async () => {
    const result = firstValueFrom(service.getAll('  coffee beans  '));
    http.expectOne({ method: 'GET', url: `${endpoint}?name=coffee%20beans` }).flush([coffee]);

    await expect(result).resolves.toEqual([coffee]);
  });

  it.each(['', ' \t '])('omits a blank name filter (%j)', async (name) => {
    const result = firstValueFrom(service.getAll(name));
    http.expectOne({ method: 'GET', url: endpoint }).flush([coffee]);

    await expect(result).resolves.toEqual([coffee]);
  });

  it('returns an empty list when no products match', async () => {
    const result = firstValueFrom(service.getAll('Tea'));
    http.expectOne({ method: 'GET', url: `${endpoint}?name=Tea` }).flush([]);

    await expect(result).resolves.toEqual([]);
  });

  it('gets a product by code and preserves the leading zero', async () => {
    const result = firstValueFrom(service.getById('090111'));
    http.expectOne({ method: 'GET', url: `${endpoint}/090111` }).flush(coffee);

    await expect(result).resolves.toEqual(coffee);
  });

  it('encodes a product code and propagates a not-found response', async () => {
    const problem = {
      type: 'about:blank',
      title: 'Not Found',
      status: 404,
      detail: 'Product not found with id: 09 0111#?',
    };
    const result = firstValueFrom(service.getById('09 0111#?'));
    const request = http.expectOne({ method: 'GET', url: `${endpoint}/09%200111%23%3F` });
    request.flush(problem, { status: 404, statusText: 'Not Found' });

    await expect(result).rejects.toMatchObject({ status: 404, error: problem });
  });
});
