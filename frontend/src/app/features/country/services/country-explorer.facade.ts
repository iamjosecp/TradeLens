import { Service, computed, inject, signal } from '@angular/core';
import { catchError, map, of, switchMap, tap, Subject } from 'rxjs';

import { CountryService } from './country.service';
import { TradeObservationService } from '../../trade/services/trade-observation.service';
import type { TradeAggregateResponse, TradeAggregationDimension } from '../../trade/models/trade-aggregate';
import type { TradeObservationFilter } from '../../trade/models/trade-observation-filter';
import type { Country } from '../models/country';

type Result<T> = { readonly kind: 'success'; readonly value: T } | { readonly kind: 'error'; readonly error: unknown };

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

  readonly countries = signal<Country[]>([]);
  readonly countryQuery = signal('');
  readonly selectedCountryId = signal<string | null>(null);
  readonly selectedCountry = signal<Country | null>(null);
  readonly comparisonCountryIds = signal<string[]>([]);
  readonly tradeAggregates = signal<TradeAggregateResponse | null>(null);

  readonly countriesLoading = signal(false);
  readonly countryLoading = signal(false);
  readonly aggregatesLoading = signal(false);
  readonly countriesError = signal<unknown | null>(null);
  readonly countryError = signal<unknown | null>(null);
  readonly aggregatesError = signal<unknown | null>(null);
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
      )
      .subscribe((result) => {
        this.aggregatesLoading.set(false);
        if (result.kind === 'success') {
          this.tradeAggregates.set(result.value);
        } else {
          this.aggregatesError.set(result.error);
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
    this.comparisonCountryIds.set([...new Set(ids)].slice(0, 2));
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

  clearSelection(): void {
    this.selectCountry(null);
    this.setComparisonCountries([]);
  }
}
