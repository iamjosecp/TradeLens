import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { TradeGlobe } from '../trade-globe/trade-globe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TradeGlobe, TranslocoPipe],
  selector: 'app-home-hero',
  templateUrl: './home-hero.html',
})
export class HomeHero {}
