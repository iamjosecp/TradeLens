import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { Country } from '../../../country/models/country';
import type { Product } from '../../models/product';
import { CountryTradeAnalysis } from '../../../country/components/country-trade-analysis/country-trade-analysis';
import type { TradeAggregateSet } from '../../../trade/models/trade-aggregate-set';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryTradeAnalysis, TranslocoPipe],
  selector: 'app-product-trade-analysis',
  templateUrl: './product-trade-analysis.html',
  host: { class: 'block' },
})
export class ProductTradeAnalysis {
  readonly analysis = input<TradeAggregateSet | null>(null);
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly load = output<TradeObservationFilter>();
  readonly retry = output<void>();

  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly invalidRange = computed(
    () => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate(),
  );

  protected setFromDate(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
  }

  protected setToDate(event: Event): void {
    this.toDate.set((event.target as HTMLInputElement).value);
  }

  protected submit(): void {
    if (this.invalidRange()) return;
    this.load.emit({
      ...(this.fromDate() ? { from: this.fromDate() } : {}),
      ...(this.toDate() ? { to: this.toDate() } : {}),
    });
  }

  protected retryAnalysis(): void {
    this.retry.emit();
  }
}
