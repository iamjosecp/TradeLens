import { ChangeDetectionStrategy, Component } from '@angular/core';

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
export class HomePage {}
