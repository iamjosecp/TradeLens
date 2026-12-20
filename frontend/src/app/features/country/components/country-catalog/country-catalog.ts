import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';
import { LanguageService } from '../../../../core/services/language.service';

import type { Country } from '../../models/country';
import { countryDisplayName } from '../../models/country-display-name';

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
  private readonly language = inject(LanguageService);

  protected readonly sortedCountries = computed(() =>
    [...this.countries()].sort((first, second) =>
      this.label(first).localeCompare(this.label(second), this.language.language(), { sensitivity: 'base' }) ||
      first.id.localeCompare(second.id),
    ),
  );

  protected label(country: Country): string {
    return countryDisplayName(country, this.language.language());
  }

  protected select(country: Country): void {
    this.countrySelected.emit(country);
  }
}
