import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';

import type { Country } from '../../models/country';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, TranslocoPipe],
  selector: 'app-country-catalog',
  templateUrl: './country-catalog.html',
  host: { class: 'block' },
})
export class CountryCatalog {
  readonly countries = input<readonly Country[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly countrySelected = output<Country>();
  readonly retry = output<void>();

  protected readonly sortedCountries = computed(() =>
    [...this.countries()].sort((first, second) =>
      first.name.localeCompare(second.name, undefined, { sensitivity: 'base' }) ||
      first.id.localeCompare(second.id),
    ),
  );

  protected select(country: Country): void {
    this.countrySelected.emit(country);
  }
}
