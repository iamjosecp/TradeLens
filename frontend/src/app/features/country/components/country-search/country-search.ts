import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { CountryFlag } from '../../../../shared/country-flag/country-flag';
import { countryFlagUrl } from '../../../../shared/country-flag/country-flag-url';
import type { Country } from '../../models/country';
import { countryDisplayName } from '../../models/country-display-name';
import { LanguageService } from '../../../../core/services/language.service';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, TranslocoPipe],
  selector: 'app-country-search',
  templateUrl: './country-search.html',
  host: { class: 'block' },
})
export class CountrySearch {
  readonly countries = input<readonly Country[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly inputId = input('country-search');
  readonly labelKey = input('countries.search.label');
  readonly placeholderKey = input('countries.search.placeholder');
  readonly countrySelected = output<Country | null>();
  readonly queryChanged = output<string>();
  private readonly language = inject(LanguageService);

  protected readonly query = signal('');
  protected readonly isOpen = signal(false);
  protected readonly activeIndex = signal(0);
  protected readonly listboxId = computed(() => `${this.inputId()}-listbox`);
  protected readonly selectedFlag = computed(() => countryFlagUrl(this.selectedId()));
  protected readonly displayValue = computed(() => {
    const selectedCountry = this.countries().find((country) => country.id === this.selectedId());
    return selectedCountry ? this.label(selectedCountry) : this.query();
  });
  protected readonly results = computed(() => {
    const query = this.query().trim();
    const countries = this.countries();
    const matches = query
      ? countries.filter((country) => matchesCountry(country, query, this.language.language()))
      : countries;
    return matches.slice(0, 8);
  });

  protected label(country: Country): string {
    return countryDisplayName(country, this.language.language());
  }

  protected onInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.queryChanged.emit(this.query());
    this.activeIndex.set(0);
    this.isOpen.set(true);
    this.countrySelected.emit(null);
  }

  protected onFocus(): void {
    this.isOpen.set(true);
  }

  protected onFocusOut(event: FocusEvent): void {
    const nextTarget = event.relatedTarget;
    const currentTarget = event.currentTarget;
    if (
      !(nextTarget instanceof Node) ||
      !(currentTarget instanceof HTMLElement) ||
      !currentTarget.contains(nextTarget)
    ) {
      this.isOpen.set(false);
    }
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.isOpen.set(false);
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.isOpen.set(true);
      this.activeIndex.update((index) => Math.min(index + 1, Math.max(this.results().length - 1, 0)));
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((index) => Math.max(index - 1, 0));
      return;
    }

    if (event.key === 'Enter' && this.isOpen()) {
      event.preventDefault();
      const country = this.results()[this.activeIndex()];
      if (country) this.selectCountry(country);
    }
  }

  protected selectCountry(country: Country): void {
    this.query.set('');
    this.isOpen.set(false);
    this.countrySelected.emit(country);
  }

  protected clear(): void {
    this.query.set('');
    this.queryChanged.emit('');
    this.activeIndex.set(0);
    this.isOpen.set(false);
    this.countrySelected.emit(null);
  }
}

export function matchesCountry(country: Country, query: string, language: string): boolean {
  const label = countryDisplayName(country, language);
  return normalize(`${label} ${country.name} ${country.id} ${country.description}`).includes(normalize(query.trim()));
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase();
}
