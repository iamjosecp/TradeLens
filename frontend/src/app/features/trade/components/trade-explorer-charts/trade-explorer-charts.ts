import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, distinctUntilChanged, forkJoin, map, of, startWith, switchMap } from 'rxjs';

import { ProductBreakdown } from '../../../dashboard/components/product-breakdown/product-breakdown';
import { TradeTrendChart } from '../../../dashboard/components/trade-trend-chart/trade-trend-chart';
import type { Product } from '../../../product/models/product';
import type { TradeAggregateResponse } from '../../models/trade-aggregate';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';
import { TradeObservationService } from '../../services/trade-observation.service';

type ChartState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'ready'; periods: TradeAggregateResponse; products: TradeAggregateResponse };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ProductBreakdown, TradeTrendChart, TranslocoPipe],
  selector: 'app-trade-explorer-charts',
  host: { class: 'block min-w-0' },
  template: `
    @let data = state();
    @if (data.kind === 'error') {
      <div class="mb-4 flex flex-wrap items-center justify-between gap-3 border-y border-tl-border py-3" role="alert">
        <p class="m-0 text-sm text-tl-muted">{{ 'trade.visualizations.error' | transloco }}</p>
        <button type="button" class="border-b border-tl-primary pb-1 text-sm text-tl-primary"
          (click)="retry()">
          {{ 'common.retry' | transloco }}
        </button>
      </div>
    }
    <div class="grid min-w-0 gap-8 xl:grid-cols-2">
      <app-trade-trend-chart [response]="data.kind === 'ready' ? data.periods : null"
        [loading]="data.kind === 'loading'" [hasError]="data.kind === 'error'" />
      <app-product-breakdown [response]="data.kind === 'ready' ? data.products : null" [products]="products()"
        [loading]="data.kind === 'loading'" [hasError]="data.kind === 'error'"
        [selectedProductId]="filters().productId ?? ''" (productSelected)="productSelected.emit($event)" />
    </div>
  `,
})
export class TradeExplorerCharts {
  readonly filters = input.required<TradeObservationFilter>();
  readonly products = input<readonly Product[]>([]);
  readonly productSelected = output<string>();

  private readonly trades = inject(TradeObservationService);
  private readonly attempt = signal(0);
  private readonly query = computed(() => {
    const filters = this.filters();
    return {
      filters,
      key: JSON.stringify(Object.entries(filters).filter(([, value]) => value !== undefined).sort()),
      attempt: this.attempt(),
    };
  });
  protected readonly state = toSignal(
    toObservable(this.query).pipe(
      distinctUntilChanged((previous, next) => previous.key === next.key && previous.attempt === next.attempt),
      switchMap(({ filters }) =>
        forkJoin({
          periods: this.trades.getAggregates(filters, 'PERIOD', 500),
          products: this.trades.getAggregates(filters, 'PRODUCT', 500),
        }).pipe(
          map((data): ChartState => ({ kind: 'ready', ...data })),
          catchError(() => of<ChartState>({ kind: 'error' })),
          startWith<ChartState>({ kind: 'loading' }),
        ),
      ),
    ),
    { initialValue: { kind: 'loading' } satisfies ChartState },
  );

  protected retry(): void {
    this.attempt.update((attempt) => attempt + 1);
  }
}
