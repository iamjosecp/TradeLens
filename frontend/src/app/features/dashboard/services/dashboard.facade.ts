import { Service, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, map, of, Subject, switchMap, tap } from 'rxjs';

import type { TradeObservationFilter } from '../../trade/models/trade-observation-filter';
import { TradeObservationService } from '../../trade/services/trade-observation.service';
import type { DashboardAnalytics, DashboardView } from '../models/dashboard-analytics';

type AnalyticsResult =
  | { readonly kind: 'success'; readonly data: DashboardAnalytics }
  | { readonly kind: 'error'; readonly error: unknown };

@Service()
export class DashboardFacade {
  private readonly tradeService = inject(TradeObservationService);
  private readonly queries = new Subject<TradeObservationFilter>();

  readonly filters = signal<TradeObservationFilter>({});
  readonly view = signal<DashboardView>('globe');
  readonly data = signal<DashboardAnalytics | null>(null);
  readonly loading = signal(false);
  readonly error = signal<unknown | null>(null);
  readonly hasLoaded = signal(false);
  readonly hasNoResults = computed(() => {
    const data = this.data();
    return (
      data !== null &&
      data.periods.content.length === 0 &&
      data.partners.content.length === 0 &&
      data.products.content.length === 0 &&
      data.relationships.content.length === 0
    );
  });
  readonly hasTruncatedData = computed(() => {
    const data = this.data();
    return (
      data !== null &&
      (data.periods.truncated ||
        data.partners.truncated ||
        data.products.truncated ||
        data.relationships.truncated)
    );
  });

  constructor() {
    this.queries
      .pipe(
        tap((filters) => {
          this.filters.set(filters);
          this.loading.set(true);
          this.error.set(null);
          this.data.set(null);
          this.hasLoaded.set(true);
        }),
        switchMap((filters) =>
          this.tradeService.getAggregateSet(filters).pipe(
            map((data): AnalyticsResult => ({ kind: 'success', data })),
            catchError((error: unknown) => of({ kind: 'error', error } as const)),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((result) => {
        this.loading.set(false);
        if (result.kind === 'success') {
          this.data.set(result.data);
        } else {
          this.error.set(result.error);
        }
      });
  }

  load(filters: TradeObservationFilter = this.filters()): void {
    if (!isValidFilters(filters)) {
      return;
    }
    this.queries.next({ ...filters });
  }

  applyFilters(filters: TradeObservationFilter): boolean {
    if (!isValidFilters(filters)) {
      return false;
    }
    this.load(filters);
    return true;
  }

  resetFilters(): void {
    this.load({});
  }

  setView(view: DashboardView): void {
    this.view.set(view);
  }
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
