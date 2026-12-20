import { ChangeDetectionStrategy, Component, computed, effect, input, model } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import { aggregateSeriesFor } from '../../models/aggregate-series';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-trade-series-picker',
  templateUrl: './trade-series-picker.html',
  host: { class: 'block min-w-0' },
})
export class TradeSeriesPicker {
  readonly aggregates = input<readonly TradeAggregate[]>([]);
  readonly selectedKey = model('');

  protected readonly series = computed(() => aggregateSeriesFor(this.aggregates()));

  constructor() {
    effect(() => {
      const options = this.series();
      const selectedKey = this.selectedKey();
      if (options.length > 0 && !options.some((option) => option.key === selectedKey)) {
        this.selectedKey.set(options[0]!.key);
      } else if (options.length === 0 && selectedKey !== '') {
        this.selectedKey.set('');
      }
    });
  }

  protected selectSeries(event: Event): void {
    this.selectedKey.set((event.target as HTMLSelectElement).value);
  }
}
