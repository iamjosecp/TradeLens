import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';

import type { Country } from '../../models/country';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, TranslocoPipe],
  selector: 'app-country-overview',
  templateUrl: './country-overview.html',
  host: { class: 'block' },
})
export class CountryOverview {
  readonly country = input<Country | null>(null);
}
