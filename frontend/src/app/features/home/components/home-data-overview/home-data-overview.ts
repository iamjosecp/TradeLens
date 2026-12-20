import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { TradeTrendChart } from '../../../dashboard/components/trade-trend-chart/trade-trend-chart';
import type { TradeAggregateResponse } from '../../../trade/models/trade-aggregate';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TradeTrendChart, TranslocoPipe],
  selector: 'app-home-data-overview',
  templateUrl: './home-data-overview.html',
})
export class HomeDataOverview {
  readonly periods = input<TradeAggregateResponse | null>(null);
}
