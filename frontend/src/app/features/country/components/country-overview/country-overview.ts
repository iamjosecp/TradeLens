import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import type { Country } from '../../models/country';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-country-overview',
  templateUrl: './country-overview.html',
  host: { class: 'block' },
})
export class CountryOverview {
  readonly country = input<Country | null>(null);
}
