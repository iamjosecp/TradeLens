import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';
import { LanguageService } from '../../../../core/services/language.service';

import type { Country } from '../../models/country';
import { countryDisplayName } from '../../models/country-display-name';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, TranslocoPipe],
  selector: 'app-country-overview',
  templateUrl: './country-overview.html',
  host: { class: 'block' },
})
export class CountryOverview {
  readonly country = input<Country | null>(null);
  private readonly language = inject(LanguageService);
  protected readonly name = computed(() => {
    const country = this.country();
    return country ? countryDisplayName(country, this.language.language()) : '';
  });
  protected readonly description = computed(() => {
    const country = this.country();
    const value = country?.description.trim();
    if (!country || !value || value === countryDisplayName(country, 'en') || value === this.name()) return '';
    return value;
  });
}
