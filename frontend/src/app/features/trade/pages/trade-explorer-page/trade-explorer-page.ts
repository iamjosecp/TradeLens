import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, type ParamMap, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { SidebarPanelContent } from '../../../../layouts/main-layout/sidebar-panel';
import { catchError, of } from 'rxjs';

import { CountryService } from '../../../country/services/country.service';
import type { Country } from '../../../country/models/country';
import { ProductService } from '../../../product/services/product.service';
import type { Product } from '../../../product/models/product';
import { TradeActiveFilters } from '../../components/trade-active-filters/trade-active-filters';
import { TradeExplorerCharts } from '../../components/trade-explorer-charts/trade-explorer-charts';
import { TradeFilters } from '../../components/trade-filters/trade-filters';
import { TradeObservationTable } from '../../components/trade-observation-table/trade-observation-table';
import { TradePagination } from '../../components/trade-pagination/trade-pagination';
import { TradeResultsSummary } from '../../components/trade-results-summary/trade-results-summary';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';
import type { TradeSort, TradeSortField } from '../../services/trade-explorer.facade';
import { TRADE_SORT_FIELDS, TradeExplorerFacade } from '../../services/trade-explorer.facade';

const DEFAULT_SORT: TradeSort = 'period,desc';
const DEFAULT_PAGE_SIZE = 50;
const FILTER_KEYS = [
  'reporterId',
  'partnerId',
  'productId',
  'datasetCode',
  'frequency',
  'flow',
  'indicator',
] as const satisfies readonly (keyof TradeObservationFilter)[];

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SidebarPanelContent,
    TradeActiveFilters,
    TradeExplorerCharts,
    TradeFilters,
    TradeObservationTable,
    TradePagination,
    TradeResultsSummary,
    RouterLink,
    TranslocoPipe,
  ],
  providers: [TradeExplorerFacade],
  selector: 'app-trade-explorer-page',
  templateUrl: './trade-explorer-page.html',
  host: { class: 'block' },
})
export class TradeExplorerPage {
  readonly facade = inject(TradeExplorerFacade);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly countryService = inject(CountryService);
  private readonly productService = inject(ProductService);
  protected readonly showingCharts = this.route.snapshot.data['visualizations'] === true;

  protected readonly countries = signal<Country[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly countriesLoading = signal(false);
  protected readonly productsLoading = signal(false);
  protected readonly countriesError = signal(false);
  protected readonly productsError = signal(false);

  constructor() {
    inject(ViewportScroller).scrollToPosition([0, 0]);
    this.loadCountries();
    this.loadProducts();
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.restoreFromQuery(params);
    });
  }

  applyFilters(filters: TradeObservationFilter): void {
    if (this.facade.applyFilters(filters, !this.showingCharts)) this.writeQueryState();
  }

  protected selectChartProduct(productId: string): void {
    this.applyFilters({ ...this.facade.filters(), productId: productId || undefined });
  }

  resetFilters(): void {
    this.applyFilters({});
  }

  removeFilter(key: keyof TradeObservationFilter): void {
    const filters = { ...this.facade.filters() };
    delete filters[key];
    this.applyFilters(filters);
  }

  setPage(page: number): void {
    if (this.facade.setPage(page)) this.writeQueryState();
  }

  setPageSize(size: number): void {
    if (this.facade.setPageSize(size)) this.writeQueryState();
  }

  setSort(sort: TradeSort): void {
    if (this.facade.setSort(sort)) this.writeQueryState();
  }

  retrySearch(): void {
    this.facade.retry();
  }

  retryCountries(): void {
    this.loadCountries();
  }

  retryProducts(): void {
    this.loadProducts();
  }

  private loadCountries(): void {
    this.countriesLoading.set(true);
    this.countriesError.set(false);
    this.countryService
      .getAll()
      .pipe(
        catchError(() => {
          this.countriesError.set(true);
          return of([]);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((countries) => {
        this.countries.set(countries);
        this.countriesLoading.set(false);
      });
  }

  private loadProducts(): void {
    this.productsLoading.set(true);
    this.productsError.set(false);
    this.productService
      .getAll()
      .pipe(
        catchError(() => {
          this.productsError.set(true);
          return of([]);
        }),
        takeUntilDestroyed(),
      )
      .subscribe((products) => {
        this.products.set(products);
        this.productsLoading.set(false);
      });
  }

  private restoreFromQuery(params: ParamMap): void {
    const filters = filtersFromQuery(params);
    const page = integerParameter(params.get('page'), 0, 0, Number.MAX_SAFE_INTEGER);
    const pageSize = integerParameter(params.get('size'), DEFAULT_PAGE_SIZE, 1, 100);
    const sort = sortParameter(params.get('sort'));

    if (
      (this.showingCharts || this.facade.hasSearched()) &&
      filtersEqual(filters, this.facade.filters()) &&
      page === this.facade.page() &&
      pageSize === this.facade.pageSize() &&
      sort === this.facade.sort()
    ) {
      return;
    }

    this.facade.restore(filters, page, pageSize, sort, !this.showingCharts);
    this.writeQueryState();
  }

  private writeQueryState(): void {
    const filters = this.facade.filters();
    const queryParams: Record<string, string> = {
      page: String(this.facade.page()),
      size: String(this.facade.pageSize()),
      sort: this.facade.sort(),
    };

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) queryParams[key] = String(value);
    }

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }
}

function filtersFromQuery(params: ParamMap): TradeObservationFilter {
  const filters: TradeObservationFilter = {};
  for (const key of FILTER_KEYS) {
    const value = params.get(key)?.trim();
    if (value) filters[key] = value;
  }

  const from = dateParameter(params.get('from'));
  const to = dateParameter(params.get('to'));
  if (from && to && from <= to) {
    filters.from = from;
    filters.to = to;
  } else if (from && !to) {
    filters.from = from;
  } else if (to && !from) {
    filters.to = to;
  }

  const minValue = numericParameter(params.get('minValue'));
  const maxValue = numericParameter(params.get('maxValue'));
  if (minValue !== undefined && maxValue !== undefined && minValue <= maxValue) {
    filters.minValue = minValue;
    filters.maxValue = maxValue;
  } else if (minValue !== undefined && maxValue === undefined) {
    filters.minValue = minValue;
  } else if (maxValue !== undefined && minValue === undefined) {
    filters.maxValue = maxValue;
  }

  return filters;
}

function integerParameter(
  value: string | null,
  fallback: number,
  minimum: number,
  maximum: number,
): number {
  if (value === null || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : fallback;
}

function numericParameter(value: string | null): number | undefined {
  if (value === null || value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function dateParameter(value: string | null): string | undefined {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
    ? value
    : undefined;
}

function sortParameter(value: string | null): TradeSort {
  if (value === null) return DEFAULT_SORT;
  const [field, direction, extra] = value.split(',');
  return extra === undefined &&
    (TRADE_SORT_FIELDS as readonly string[]).includes(field ?? '') &&
    (direction === 'asc' || direction === 'desc')
    ? `${field as TradeSortField},${direction}`
    : DEFAULT_SORT;
}

function filtersEqual(first: TradeObservationFilter, second: TradeObservationFilter): boolean {
  const keys = new Set([
    ...(Object.keys(first) as (keyof TradeObservationFilter)[]),
    ...(Object.keys(second) as (keyof TradeObservationFilter)[]),
  ]);
  return [...keys].every((key) => first[key] === second[key]);
}
