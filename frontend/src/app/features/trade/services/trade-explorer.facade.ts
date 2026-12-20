import { Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, Subject, switchMap, tap } from 'rxjs';

import type { PageResponse } from '../../../shared/models/page-response';
import type { TradeObservation } from '../models/trade-observation';
import type { TradeObservationFilter } from '../models/trade-observation-filter';
import { TradeObservationService } from './trade-observation.service';

export const TRADE_SORT_FIELDS = [
  'id',
  'period',
  'value',
  'reporterId',
  'partnerId',
  'productId',
  'datasetCode',
  'frequency',
  'flow',
  'indicator',
] as const;

export type TradeSortField = (typeof TRADE_SORT_FIELDS)[number];
export type TradeSortDirection = 'asc' | 'desc';
export type TradeSort = `${TradeSortField},${TradeSortDirection}`;

interface SearchQuery {
  readonly filters: TradeObservationFilter;
  readonly page: number;
  readonly size: number;
  readonly sort: TradeSort;
}

type SearchResult =
  | { readonly kind: 'success'; readonly response: PageResponse<TradeObservation> }
  | { readonly kind: 'error'; readonly error: unknown };

const DEFAULT_SORT: TradeSort = 'period,desc';
const DEFAULT_PAGE_SIZE = 50;

@Service()
export class TradeExplorerFacade {
  private readonly tradeService = inject(TradeObservationService);
  private readonly searches = new Subject<SearchQuery>();

  readonly filters = signal<TradeObservationFilter>({});
  readonly results = signal<TradeObservation[]>([]);
  readonly page = signal(0);
  readonly pageSize = signal(DEFAULT_PAGE_SIZE);
  readonly sort = signal<TradeSort>(DEFAULT_SORT);
  readonly pageResponse = signal<PageResponse<TradeObservation>['page']>({
    size: DEFAULT_PAGE_SIZE,
    number: 0,
    totalElements: 0,
    totalPages: 0,
  });
  readonly loading = signal(false);
  readonly error = signal<unknown | null>(null);
  readonly hasSearched = signal(false);
  readonly hasNoResults = computed(
    () =>
      this.hasSearched() && !this.loading() && this.error() === null && this.results().length === 0,
  );
  readonly hasNextPage = computed(() => this.page() + 1 < this.pageResponse().totalPages);
  readonly hasPreviousPage = computed(() => this.page() > 0);

  constructor() {
    this.searches
      .pipe(
        tap(() => {
          this.hasSearched.set(true);
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(({ filters, page, size, sort }) =>
          this.tradeService.search(filters, page, size, sort).pipe(
            map((response): SearchResult => ({ kind: 'success', response })),
            catchError((error: unknown) => of({ kind: 'error', error } as const)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (result.kind === 'success') {
          this.results.set(result.response.content);
          this.pageResponse.set(result.response.page);
          this.page.set(result.response.page.number);
          this.pageSize.set(result.response.page.size);
        } else {
          this.error.set(result.error);
        }
      });
  }

  load(): void {
    this.searches.next(this.currentQuery());
  }

  restore(filters: TradeObservationFilter, page: number, size: number, sort: string, searchObservations = true): void {
    if (!isValidFilters(filters)) return;
    this.filters.set(filters);
    this.page.set(validNonNegativeInteger(page) ? page : 0);
    this.pageSize.set(validPageSize(size) ? size : DEFAULT_PAGE_SIZE);
    this.sort.set(isTradeSort(sort) ? sort : DEFAULT_SORT);
    if (searchObservations) this.load();
  }

  applyFilters(filters: TradeObservationFilter, searchObservations = true): boolean {
    if (!isValidFilters(filters)) return false;
    this.filters.set(filters);
    this.page.set(0);
    if (searchObservations) this.load();
    return true;
  }

  resetFilters(): void {
    this.applyFilters({});
  }

  setPage(page: number): boolean {
    if (!validNonNegativeInteger(page)) return false;
    if (page > 0 && page >= this.pageResponse().totalPages) return false;
    this.page.set(page);
    this.load();
    return true;
  }

  setPageSize(size: number): boolean {
    if (!validPageSize(size)) return false;
    this.pageSize.set(size);
    this.page.set(0);
    this.load();
    return true;
  }

  setSort(sort: string): boolean {
    if (!isTradeSort(sort)) return false;
    this.sort.set(sort);
    this.page.set(0);
    this.load();
    return true;
  }

  retry(): void {
    this.load();
  }

  private currentQuery(): SearchQuery {
    return {
      filters: this.filters(),
      page: this.page(),
      size: this.pageSize(),
      sort: this.sort(),
    };
  }
}

function validNonNegativeInteger(value: number): boolean {
  return Number.isInteger(value) && value >= 0;
}

function validPageSize(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 100;
}

function isValidFilters(filters: TradeObservationFilter): boolean {
  return (
    (filters.minValue === undefined || Number.isFinite(filters.minValue)) &&
    (filters.maxValue === undefined || Number.isFinite(filters.maxValue)) &&
    !(filters.from && filters.to && filters.from > filters.to) &&
    !(
      filters.minValue !== undefined &&
      filters.maxValue !== undefined &&
      filters.minValue > filters.maxValue
    )
  );
}

function isTradeSort(value: string): value is TradeSort {
  const [field, direction, extra] = value.split(',');
  return (
    extra === undefined &&
    (TRADE_SORT_FIELDS as readonly string[]).includes(field ?? '') &&
    (direction === 'asc' || direction === 'desc')
  );
}
