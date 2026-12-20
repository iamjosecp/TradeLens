import { Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap, tap, Subject } from 'rxjs';

import type { TradeAggregateResponse, TradeAggregationDimension } from '../../trade/models/trade-aggregate';
import type { TradeAggregateSet } from '../../trade/models/trade-aggregate-set';
import type { TradeObservationFilter } from '../../trade/models/trade-observation-filter';
import { TradeObservationService } from '../../trade/services/trade-observation.service';
import type { Product } from '../models/product';
import { ProductService } from './product.service';

type Result<T> = { readonly kind: 'success'; readonly value: T } | { readonly kind: 'error'; readonly error: unknown };

interface ProductAggregateQuery {
  readonly productId: string;
  readonly filters: TradeObservationFilter;
  readonly dimension: TradeAggregationDimension;
  readonly limit: number;
}

interface ProductComparisonQuery {
  readonly productIds: readonly [string, string];
  readonly filters: TradeObservationFilter;
  readonly dimension: TradeAggregationDimension;
  readonly limit: number;
}

interface ProductAnalysisQuery {
  readonly productId: string;
  readonly filters: TradeObservationFilter;
  readonly limit: number;
}

export interface ProductComparisonAggregates {
  readonly productIds: readonly [string, string];
  readonly responses: readonly [TradeAggregateResponse, TradeAggregateResponse];
}

@Service()
export class ProductExplorerFacade {
  private readonly productService = inject(ProductService);
  private readonly tradeService = inject(TradeObservationService);
  private readonly productQueries = new Subject<void>();
  private readonly selectedProductQueries = new Subject<string | null>();
  private readonly aggregateQueries = new Subject<ProductAggregateQuery>();
  private readonly comparisonQueries = new Subject<ProductComparisonQuery | null>();
  private readonly analysisQueries = new Subject<ProductAnalysisQuery | null>();

  readonly products = signal<Product[]>([]);
  readonly selectedProductId = signal<string | null>(null);
  readonly selectedProduct = signal<Product | null>(null);
  readonly comparisonProductIds = signal<string[]>([]);
  readonly tradeAggregates = signal<TradeAggregateResponse | null>(null);
  readonly tradeAnalysis = signal<TradeAggregateSet | null>(null);
  readonly comparisonAggregates = signal<ProductComparisonAggregates | null>(null);

  readonly productsLoading = signal(false);
  readonly productLoading = signal(false);
  readonly aggregatesLoading = signal(false);
  readonly comparisonLoading = signal(false);
  readonly productsError = signal<unknown | null>(null);
  readonly productError = signal<unknown | null>(null);
  readonly aggregatesError = signal<unknown | null>(null);
  readonly comparisonError = signal<unknown | null>(null);
  readonly hasNoProducts = computed(
    () => !this.productsLoading() && this.productsError() === null && this.products().length === 0,
  );

  constructor() {
    this.productQueries
      .pipe(
        tap(() => {
          this.productsLoading.set(true);
          this.productsError.set(null);
        }),
        switchMap(() =>
          this.productService.getAll().pipe(
            map((value): Result<Product[]> => ({ kind: 'success', value })),
            catchError((error: unknown) => of({ kind: 'error', error } as const)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.productsLoading.set(false);
        if (result.kind === 'success') {
          this.products.set(result.value);
        } else {
          this.productsError.set(result.error);
          this.products.set([]);
        }
      });

    this.selectedProductQueries
      .pipe(
        tap((id) => {
          this.productLoading.set(id !== null);
          this.productError.set(null);
          this.selectedProduct.set(null);
          this.tradeAggregates.set(null);
          this.tradeAnalysis.set(null);
          this.analysisQueries.next(null);
          this.aggregatesError.set(null);
        }),
        switchMap((id) =>
          id === null
            ? of({ kind: 'cleared' as const })
            : this.productService.getById(id).pipe(
                map((value): Result<Product> => ({ kind: 'success', value })),
                catchError((error: unknown) => of({ kind: 'error', error } as const)),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.productLoading.set(false);
        if (result.kind === 'success') {
          this.selectedProduct.set(result.value);
        } else if (result.kind === 'error') {
          this.productError.set(result.error);
        }
      });

    this.aggregateQueries
      .pipe(
        tap(() => {
          this.aggregatesLoading.set(true);
          this.aggregatesError.set(null);
          this.tradeAggregates.set(null);
        }),
        switchMap(({ productId, filters, dimension, limit }) =>
          this.productAggregate(productId, filters, dimension, limit).pipe(
            map((value): Result<TradeAggregateResponse> => ({ kind: 'success', value })),
            catchError((error: unknown) => of({ kind: 'error', error } as const)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.aggregatesLoading.set(false);
        if (result.kind === 'success') {
          this.tradeAggregates.set(result.value);
        } else {
          this.aggregatesError.set(result.error);
        }
      });

    this.analysisQueries
      .pipe(
        tap((query) => {
          this.aggregatesLoading.set(query !== null);
          this.aggregatesError.set(null);
          this.tradeAnalysis.set(null);
          this.tradeAggregates.set(null);
        }),
        switchMap((query) =>
          query === null
            ? of({ kind: 'cleared' as const })
            : forkJoin({
                periods: this.productAggregate(query.productId, query.filters, 'PERIOD', query.limit),
                partners: this.productAggregate(query.productId, query.filters, 'PARTNER', query.limit),
                products: this.productAggregate(query.productId, query.filters, 'PRODUCT', query.limit),
                relationships: this.productAggregate(query.productId, query.filters, 'RELATIONSHIP', query.limit),
              }).pipe(
                map((value): Result<TradeAggregateSet> => ({ kind: 'success', value })),
                catchError((error: unknown) => of({ kind: 'error', error } as const)),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.aggregatesLoading.set(false);
        if (result.kind === 'success') {
          this.tradeAnalysis.set(result.value);
          this.tradeAggregates.set(result.value.partners);
        } else if (result.kind === 'error') {
          this.aggregatesError.set(result.error);
        }
      });

    this.comparisonQueries
      .pipe(
        tap((query) => {
          this.comparisonLoading.set(query !== null);
          this.comparisonError.set(null);
          this.comparisonAggregates.set(null);
        }),
        switchMap((query) =>
          query === null
            ? of({ kind: 'cleared' as const })
            : forkJoin([
                this.productAggregate(query.productIds[0], query.filters, query.dimension, query.limit),
                this.productAggregate(query.productIds[1], query.filters, query.dimension, query.limit),
              ]).pipe(
                map(([left, right]): Result<ProductComparisonAggregates> => ({
                  kind: 'success',
                  value: { productIds: query.productIds, responses: [left, right] },
                })),
                catchError((error: unknown) => of({ kind: 'error', error } as const)),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.comparisonLoading.set(false);
        if (result.kind === 'success') {
          this.comparisonAggregates.set(result.value);
        } else if (result.kind === 'error') {
          this.comparisonError.set(result.error);
        }
      });
  }

  loadProducts(): void {
    this.productQueries.next();
  }

  selectProduct(id: string | null): void {
    this.selectedProductId.set(id);
    this.selectedProductQueries.next(id);
  }

  setComparisonProducts(ids: readonly string[]): void {
    this.comparisonProductIds.set([...new Set(ids)].slice(0, 2));
    this.comparisonQueries.next(null);
  }

  loadTradeAggregates(
    dimension: TradeAggregationDimension,
    filters: TradeObservationFilter = {},
    limit = 100,
  ): boolean {
    const productId = this.selectedProductId();
    if (productId === null) return false;
    this.aggregateQueries.next({ productId, filters, dimension, limit });
    return true;
  }

  loadTradeAnalysis(filters: TradeObservationFilter = {}, limit = 500): boolean {
    const productId = this.selectedProductId();
    if (productId === null) return false;
    this.analysisQueries.next({ productId, filters: { ...filters }, limit });
    return true;
  }

  loadComparisonAggregates(
    dimension: TradeAggregationDimension,
    filters: TradeObservationFilter = {},
    limit = 100,
  ): boolean {
    const ids = this.comparisonProductIds();
    if (ids.length !== 2 || ids[0] === undefined || ids[1] === undefined) return false;
    this.comparisonQueries.next({ productIds: [ids[0], ids[1]], filters, dimension, limit });
    return true;
  }

  clearSelection(): void {
    this.selectProduct(null);
    this.setComparisonProducts([]);
  }

  private productAggregate(
    productId: string,
    filters: TradeObservationFilter,
    dimension: TradeAggregationDimension,
    limit: number,
  ) {
    return this.tradeService.getAggregates({ ...filters, productId }, dimension, limit);
  }

}
