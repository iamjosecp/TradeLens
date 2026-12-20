import { afterNextRender, ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { timeout } from 'rxjs';

import { TradeObservationService } from '../../../trade/services/trade-observation.service';
import { HomeDataOverview } from '../../components/home-data-overview/home-data-overview';
import { HomeExplore } from '../../components/home-explore/home-explore';
import { HomeFeatures } from '../../components/home-features/home-features';
import { HomeHero } from '../../components/home-hero/home-hero';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [HomeDataOverview, HomeExplore, HomeFeatures, HomeHero],
  selector: 'app-home-page',
  templateUrl: './home-page.html',
  host: { class: 'block' },
})
export class HomePage {
  constructor() {
    const tradeService = inject(TradeObservationService);
    afterNextRender(() => {
      // Let the prefetch complete even when the user has already opened the dashboard.
      tradeService
        .getAggregateSet()
        .pipe(timeout(15_000))
        .subscribe({
          error: () => {
            // A failed prefetch can be retried from the dashboard.
          },
        });
    });
  }
}
