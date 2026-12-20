import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import type { PageResponse } from '../../../shared/models/page-response';
import type { TradeObservation } from '../models/trade-observation';
import type { TradeSort } from './trade-explorer.facade';
import { TradeExplorerFacade } from './trade-explorer.facade';

describe('TradeExplorerFacade', () => {
  const searchUrl = '/api/v1/traders/search';
  const observation: TradeObservation = {
    id: 101,
    reporterId: 'PE',
    partnerId: 'CL',
    productId: '090111',
    datasetCode: 'COMTRADE',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'TRADE_VALUE',
    period: '2025-01-01',
    value: 12500.75,
    flag: null,
  };

  let facade: TradeExplorerFacade;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    facade = TestBed.inject(TradeExplorerFacade);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function flushPage(
    options: {
      content?: TradeObservation[];
      number?: number;
      size?: number;
      totalElements?: number;
      totalPages?: number;
    } = {},
  ) {
    const response: PageResponse<TradeObservation> = {
      content: options.content ?? [observation],
      page: {
        number: options.number ?? 0,
        size: options.size ?? 50,
        totalElements: options.totalElements ?? 1,
        totalPages: options.totalPages ?? 1,
      },
    };
    http.expectOne((request) => request.url === searchUrl).flush(response);
  }

  it('loads one bounded default page and exposes its server metadata', () => {
    expect(facade.hasNoResults()).toBe(false);
    facade.load();
    const request = http.expectOne((candidate) => candidate.url === searchUrl);
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('50');
    expect(request.request.params.get('sort')).toBe('period,desc');
    expect(facade.loading()).toBe(true);
    request.flush({
      content: [observation],
      page: { number: 0, size: 50, totalElements: 121, totalPages: 3 },
    } satisfies PageResponse<TradeObservation>);

    expect(facade.results()).toEqual([observation]);
    expect(facade.pageResponse()).toEqual({
      number: 0,
      size: 50,
      totalElements: 121,
      totalPages: 3,
    });
    expect(facade.hasNextPage()).toBe(true);
    expect(facade.loading()).toBe(false);
  });

  it('applies filters, resets pagination, and omits invalid ranges', () => {
    facade.restore({ reporterId: 'PE' }, 2, 20, 'period,asc');
    const initialRequest = http.expectOne((candidate) => candidate.url === searchUrl);
    expect(initialRequest.request.params.get('reporterId')).toBe('PE');
    expect(initialRequest.request.params.get('page')).toBe('2');
    expect(initialRequest.request.params.get('size')).toBe('20');
    expect(initialRequest.request.params.get('sort')).toBe('period,asc');
    initialRequest.flush({
      content: [observation],
      page: { number: 2, size: 20, totalElements: 45, totalPages: 3 },
    });

    expect(facade.applyFilters({ reporterId: 'CL', from: '2025-12-01', to: '2025-01-01' })).toBe(
      false,
    );
    expect(facade.applyFilters({ reporterId: 'CL', minValue: 20, maxValue: 10 })).toBe(false);
    expect(facade.applyFilters({ reporterId: 'CL', minValue: Number.NaN })).toBe(false);
    http.expectNone(searchUrl);

    expect(facade.applyFilters({ reporterId: 'CL', from: '2025-01-01', to: '2025-12-01' })).toBe(
      true,
    );
    const filteredRequest = http.expectOne((candidate) => candidate.url === searchUrl);
    expect(filteredRequest.request.params.get('reporterId')).toBe('CL');
    expect(filteredRequest.request.params.get('from')).toBe('2025-01-01');
    expect(filteredRequest.request.params.get('to')).toBe('2025-12-01');
    expect(filteredRequest.request.params.get('page')).toBe('0');
    filteredRequest.flush({
      content: [observation],
      page: { number: 0, size: 20, totalElements: 1, totalPages: 1 },
    });
  });

  it('supports bounded page-size and sort changes and refuses unsupported values', () => {
    facade.restore({}, 0, 20, 'period,desc');
    flushPage({ size: 20 });

    expect(facade.setPageSize(100)).toBe(true);
    const pageSizeRequest = http.expectOne((candidate) => candidate.url === searchUrl);
    expect(pageSizeRequest.request.params.get('size')).toBe('100');
    expect(pageSizeRequest.request.params.get('page')).toBe('0');
    pageSizeRequest.flush({
      content: [observation],
      page: { number: 0, size: 100, totalElements: 1, totalPages: 1 },
    });

    expect(facade.setSort('value,asc')).toBe(true);
    const sortRequest = http.expectOne((candidate) => candidate.url === searchUrl);
    expect(sortRequest.request.params.get('sort')).toBe('value,asc');
    sortRequest.flush({
      content: [observation],
      page: { number: 0, size: 100, totalElements: 1, totalPages: 1 },
    });

    expect(facade.setSort('value;drop table,asc')).toBe(false);
    expect(facade.setSort('unknown,desc')).toBe(false);
    expect(facade.setPageSize(101)).toBe(false);
    expect(facade.setPageSize(0)).toBe(false);
    http.expectNone(searchUrl);
  });

  it('cancels a stale query when newer filters are applied', () => {
    facade.load();
    const obsolete = http.expectOne((candidate) => candidate.url === searchUrl);
    facade.applyFilters({ reporterId: 'PE' });
    const latest = http.expectOne((candidate) => candidate.url === searchUrl);

    expect(obsolete.cancelled).toBe(true);
    expect(latest.request.params.get('reporterId')).toBe('PE');
    latest.flush({
      content: [observation],
      page: { number: 0, size: 50, totalElements: 1, totalPages: 1 },
    });
    expect(facade.results()).toEqual([observation]);
  });

  it('reports an empty result page and allows retry after an HTTP error', () => {
    facade.load();
    http
      .expectOne((candidate) => candidate.url === searchUrl)
      .flush({
        content: [],
        page: { number: 0, size: 50, totalElements: 0, totalPages: 0 },
      });
    expect(facade.hasNoResults()).toBe(true);

    facade.retry();
    const request = http.expectOne((candidate) => candidate.url === searchUrl);
    request.flush({ status: 500 }, { status: 500, statusText: 'Internal Server Error' });
    expect(facade.error()).toMatchObject({ status: 500 });
    expect(facade.hasNoResults()).toBe(false);
    expect(facade.sort()).toBe('period,desc' satisfies TradeSort);
  });
});
