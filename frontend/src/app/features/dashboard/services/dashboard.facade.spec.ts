import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { TradeAggregateResponse } from '../../trade/models/trade-aggregate';
import { DashboardFacade } from './dashboard.facade';

describe('DashboardFacade', () => {
  let facade: DashboardFacade;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    facade = TestBed.inject(DashboardFacade);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function expectAggregateRequests() {
    return ['PERIOD', 'PARTNER', 'PRODUCT', 'RELATIONSHIP'].map((groupBy) =>
      http.expectOne(
        (request) =>
          request.method === 'GET' &&
          request.url === '/api/v1/traders/aggregates' &&
          request.params.get('groupBy') === groupBy,
      ),
    );
  }

  function flushAggregates(
    requests: ReturnType<typeof expectAggregateRequests>,
    content: TradeAggregateResponse['content'] = [],
    truncated = false,
  ): void {
    for (const request of requests) {
      expect(request.request.params.get('limit')).toBe('500');
      request.flush({ content, truncated, limit: 500 } satisfies TradeAggregateResponse);
    }
  }

  it('loads bounded aggregates for each supported view and derives empty/truncated states', () => {
    expect(facade.view()).toBe('globe');
    facade.load({ reporterId: 'PE', flow: 'EXPORT' });

    const requests = expectAggregateRequests();
    for (const request of requests) {
      expect(request.request.params.get('reporterId')).toBe('PE');
      expect(request.request.params.get('flow')).toBe('EXPORT');
    }
    flushAggregates(requests, [], true);

    expect(facade.loading()).toBe(false);
    expect(facade.hasLoaded()).toBe(true);
    expect(facade.hasNoResults()).toBe(true);
    expect(facade.hasTruncatedData()).toBe(true);
  });

  it('changes view without issuing a new request and preserves selected filters', () => {
    facade.load({ reporterId: 'PE' });
    flushAggregates(expectAggregateRequests());

    facade.setView('analytics');
    facade.setView('split');

    expect(facade.view()).toBe('split');
    expect(facade.filters()).toEqual({ reporterId: 'PE' });
    http.expectNone('/api/v1/traders/aggregates');
  });

  it('cancels obsolete aggregate requests when filters change', () => {
    facade.load({ reporterId: 'PE' });
    const obsolete = expectAggregateRequests();

    expect(facade.applyFilters({ reporterId: 'DE', minValue: 0 })).toBe(true);
    expect(obsolete.every((request) => request.cancelled)).toBe(true);

    const current = expectAggregateRequests();
    for (const request of current) {
      expect(request.request.params.get('reporterId')).toBe('DE');
      expect(request.request.params.get('minValue')).toBe('0');
    }
    flushAggregates(current);
  });

  it('rejects invalid date and value ranges without sending requests', () => {
    expect(facade.applyFilters({ from: '2025-03-01', to: '2025-01-01' })).toBe(false);
    expect(facade.applyFilters({ minValue: 10, maxValue: 0 })).toBe(false);
    http.expectNone('/api/v1/traders/aggregates');
  });

  it('exposes an aggregate request error without transforming it into an empty result', () => {
    facade.load();
    const requests = expectAggregateRequests();
    requests[0]!.flush({ detail: 'unavailable' }, { status: 503, statusText: 'Unavailable' });

    expect(facade.loading()).toBe(false);
    expect(facade.data()).toBeNull();
    expect(facade.error()).not.toBeNull();
  });
});
