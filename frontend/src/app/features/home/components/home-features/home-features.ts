import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  selector: 'app-home-features',
  templateUrl: './home-features.html',
})
export class HomeFeatures {
  protected readonly researchAreas = [
    { id: 'countries', route: '/countries' },
    { id: 'products', route: '/products' },
    { id: 'relationships', route: '/trade' },
    { id: 'history', route: '/dashboard' },
  ] as const;
}
