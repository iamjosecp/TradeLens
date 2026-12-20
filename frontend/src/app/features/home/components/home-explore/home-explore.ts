import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, TranslocoPipe],
  selector: 'app-home-explore',
  templateUrl: './home-explore.html',
})
export class HomeExplore {
  protected readonly sections = [
    { id: 'countries', route: '/countries' },
    { id: 'products', route: '/products' },
    { id: 'trade', route: '/trade' },
  ] as const;
}
