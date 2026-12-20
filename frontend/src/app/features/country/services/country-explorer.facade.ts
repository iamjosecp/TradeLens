import { Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, map, of, switchMap, tap, Subject } from 'rxjs';

import { CountryService } from './country.service';
import { TradeObservationService } from '../../trade/services/trade-observation.service';
import type { TradeAggregateResponse, TradeAggregationDimension } from '../../trade/models/trade-aggregate';
import type { TradeAggregateSet } from '../../trade/models/trade-aggregate-set';
import type { TradeObservationFilter } from '../../trade/models/trade-observation-filter';
import type { Country } from '../models/country';

type Result<T> = { readonly kind: 'success'; readonly value: T } | { readonly kind: 'error'; readonly error: unknown };

export const MAX_COMPARISON_COUNTRIES = 4;

export interface CountryComparisonAggregates {
  readonly countryIds: readonly string[];
  readonly responses: readonly TradeAggregateResponse[];
}

interface ComparisonQuery {
  readonly countryIds: readonly string[];
  readonly filters: TradeObservationFilter;
  readonly dimension: TradeAggregationDimension;
  readonly limit: number;
  readonly perspective: 'reporterId' | 'partnerId';
}

interface CountryAnalysisQuery {
  readonly reporterId: string;
  readonly filters: TradeObservationFilter;
  readonly limit: number;
}

@Service()
export class CountryExplorerFacade {
  private readonly countryService = inject(CountryService);
  private readonly tradeService = inject(TradeObservationService);
  private readonly countryQueries = new Subject<string>();
  private readonly selectedCountryQueries = new Subject<string | null>();
  private readonly aggregateQueries = new Subject<{
    readonly reporterId: string;
    readonly filters: TradeObservationFilter;
    readonly dimension: TradeAggregationDimension;
    readonly limit: number;
  }>();
  private readonly comparisonQueries = new Subject<ComparisonQuery | null>();
  private readonly analysisQueries = new Subject<CountryAnalysisQuery | null>();

  readonly countries = signal<Country[]>([]);
  readonly countryQuery = signal('');
  readonly selectedCountryId = signal<string | null>(null);
  readonly selectedCountry = signal<Country | null>(null);
  readonly comparisonCountryIds = signal<string[]>([]);
  readonly comparisonAggregates = signal<CountryComparisonAggregates | null>(null);
  readonly tradeAggregates = signal<TradeAggregateResponse | null>(null);
  readonly tradeAnalysis = signal<TradeAggregateSet | null>(null);
  readonly analysisIsPartner = signal(false);

  readonly countriesLoading = signal(false);
  readonly countryLoading = signal(false);
  readonly aggregatesLoading = signal(false);
  readonly comparisonLoading = signal(false);
  readonly countriesError = signal<unknown | null>(null);
  readonly countryError = signal<unknown | null>(null);
  readonly aggregatesError = signal<unknown | null>(null);
  readonly comparisonError = signal<unknown | null>(null);
  readonly hasNoCountries = computed(
    () => !this.countriesLoading() && this.countriesError() === null && this.countries().length === 0,
  );
  readonly hasNoTradeAggregates = computed(
    () => this.tradeAggregates() !== null && this.tradeAggregates()!.content.length === 0,
  );

  constructor() {
    this.countryQueries
      .pipe(
        tap(() => {
          this.countriesLoading.set(true);
          this.countriesError.set(null);
        }),
        switchMap((name) =>
          this.countryService.getAll(name).pipe(
            map((value): Result<Country[]> => ({ kind: 'success', value })),
            catchError((error: unknown) => of({ kind: 'error', error } as const)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.countriesLoading.set(false);
        if (result.kind === 'success') {
          this.countries.set(result.value);
        } else {
          this.countriesError.set(result.error);
          this.countries.set([]);
        }
      });

    this.selectedCountryQueries
      .pipe(
        tap((id) => {
          this.countryLoading.set(id !== null);
          this.countryError.set(null);
          this.selectedCountry.set(null);
          this.tradeAggregates.set(null);
          this.tradeAnalysis.set(null);
          this.analysisIsPartner.set(false);
          this.analysisQueries.next(null);
          this.aggregatesError.set(null);
        }),
        switchMap((id) =>
          id === null
            ? of({ kind: 'cleared' as const })
            : this.countryService.getById(id).pipe(
                map((value): Result<Country> => ({ kind: 'success', value })),
                catchError((error: unknown) => of({ kind: 'error', error } as const)),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.countryLoading.set(false);
        if (result.kind === 'success') {
          this.selectedCountry.set(result.value);
        } else if (result.kind === 'error') {
          this.countryError.set(result.error);
        }
      });

    this.aggregateQueries
      .pipe(
        tap(() => {
          this.aggregatesLoading.set(true);
          this.aggregatesError.set(null);
          this.tradeAggregates.set(null);
        }),
        switchMap(({ reporterId, filters, dimension, limit }) =>
          this.tradeService
            .getAggregates({ ...filters, reporterId }, dimension, limit)
            .pipe(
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
                periods: this.tradeService.getAggregates(
                  { ...query.filters, reporterId: query.reporterId }, 'PERIOD', query.limit,
                ),
                partners: this.tradeService.getAggregates(
                  { ...query.filters, reporterId: query.reporterId }, 'PARTNER', query.limit,
                ),
                products: this.tradeService.getAggregates(
                  { ...query.filters, reporterId: query.reporterId }, 'PRODUCT', query.limit,
                ),
                relationships: this.tradeService.getAggregates(
                  { ...query.filters, reporterId: query.reporterId }, 'RELATIONSHIP', query.limit,
                ),
                partnerRelationships: this.tradeService.getAggregates(
                  { ...query.filters, partnerId: query.reporterId }, 'RELATIONSHIP', query.limit,
                ),
              }).pipe(
                switchMap(({ partnerRelationships, ...declared }) => {
                  const relationships = mergeRelationships(declared.relationships, partnerRelationships);
                  if (declared.periods.content.length || declared.products.content.length || !partnerRelationships.content.length) {
                    return of({ analysis: { ...declared, relationships }, asPartner: false });
                  }
                  const filters = { ...query.filters, partnerId: query.reporterId };
                  return forkJoin({
                    periods: this.tradeService.getAggregates(filters, 'PERIOD', query.limit),
                    products: this.tradeService.getAggregates(filters, 'PRODUCT', query.limit),
                  }).pipe(map((groups) => ({
                    analysis: { ...declared, ...groups, relationships }, asPartner: true,
                  })));
                }),
                map((value): Result<{ analysis: TradeAggregateSet; asPartner: boolean }> => ({ kind: 'success', value })),
                catchError((error: unknown) => of({ kind: 'error', error } as const)),
              ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.aggregatesLoading.set(false);
        if (result.kind === 'success') {
          this.tradeAnalysis.set(result.value.analysis);
          this.analysisIsPartner.set(result.value.asPartner);
          this.tradeAggregates.set(result.value.analysis.partners);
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
            : forkJoin(query.countryIds.map((reporterId) =>
                this.tradeService.getAggregates(
                  { ...query.filters, [query.perspective]: reporterId }, query.dimension, query.limit,
                ),
              )).pipe(
                map((responses): Result<CountryComparisonAggregates> => ({
                  kind: 'success',
                  value: { countryIds: query.countryIds, responses },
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

  loadCountries(query = this.countryQuery()): void {
    this.countryQuery.set(query);
    this.countryQueries.next(query.trim());
  }

  selectCountry(id: string | null): void {
    this.selectedCountryId.set(id);
    this.selectedCountryQueries.next(id);
  }

  setComparisonCountries(ids: readonly string[]): void {
    this.comparisonCountryIds.set([...new Set(ids)].slice(0, MAX_COMPARISON_COUNTRIES));
    this.comparisonQueries.next(null);
  }

  loadTradeAggregates(
    dimension: TradeAggregationDimension,
    filters: TradeObservationFilter = {},
    limit = 100,
  ): boolean {
    const reporterId = this.selectedCountryId();
    if (reporterId === null) return false;

    this.aggregateQueries.next({ reporterId, filters, dimension, limit });
    return true;
  }

  loadTradeAnalysis(filters: TradeObservationFilter = {}, limit = 500): boolean {
    const reporterId = this.selectedCountryId();
    if (reporterId === null) return false;
    this.analysisQueries.next({ reporterId, filters: { ...filters }, limit });
    return true;
  }

  loadComparisonAggregates(
    dimension: TradeAggregationDimension,
    filters: TradeObservationFilter = {},
    limit = 100,
    perspective: ComparisonQuery['perspective'] = 'reporterId',
  ): boolean {
    const ids = this.comparisonCountryIds();
    if (ids.length < 2) return false;

    this.comparisonQueries.next({
      countryIds: [...ids],
      filters,
      dimension,
      limit,
      perspective,
    });
    return true;
  }

  clearSelection(): void {
    this.selectCountry(null);
    this.setComparisonCountries([]);
  }
}

function mergeRelationships(first: TradeAggregateResponse, second: TradeAggregateResponse): TradeAggregateResponse {
  const rows = new Map([...first.content, ...second.content].map((row) => [
    JSON.stringify([row.reporterId, row.partnerId, row.datasetCode, row.frequency, row.flow, row.indicator]),
    row,
  ]));
  const limit = first.limit;
  return {
    content: [...rows.values()].slice(0, limit),
    truncated: first.truncated || second.truncated || rows.size > limit,
    limit,
  };
}
