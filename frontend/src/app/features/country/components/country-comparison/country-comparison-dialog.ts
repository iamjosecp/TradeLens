import { ChangeDetectionStrategy, Component, computed, inject, signal, type Signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';

import { CountryFlag } from '../../../../shared/country-flag/country-flag';
import { LanguageService } from '../../../../core/services/language.service';
import type { Country } from '../../models/country';
import { countryDisplayName } from '../../models/country-display-name';
import { MAX_COMPARISON_COUNTRIES } from '../../services/country-explorer.facade';

interface ComparisonDialogData {
  readonly countries: Signal<readonly Country[]>;
  readonly selected: readonly string[];
}

@Component({
  imports: [CountryFlag, MatDialogModule, TranslocoPipe],
  template: `
    <h2 mat-dialog-title>{{ 'countries.comparison.title' | transloco }}</h2>
    <mat-dialog-content>
      <p class="mb-4 mt-0 text-sm text-tl-muted">{{ 'countries.comparison.selectorHint' | transloco }}</p>
      <label class="grid gap-1 text-label text-tl-muted">
        {{ 'countries.search.label' | transloco }}
        <input
          #search
          class="min-h-11 w-full rounded-control border border-tl-border-strong bg-tl-surface px-3 text-tl-text"
          type="search"
          (input)="query.set(search.value)"
        />
      </label>
      <p class="my-3 text-sm text-tl-muted" aria-live="polite">
        {{ 'countries.comparison.selectedCount' | transloco: { count: selected().length, max: max } }}
      </p>
      <div class="grid divide-y divide-tl-border">
        @for (country of shownCountries(); track country.id) {
          <label class="flex items-center gap-3 py-2 text-sm text-tl-text has-disabled:opacity-50">
            <input
              class="size-4 shrink-0 accent-tl-primary"
              type="checkbox"
              [checked]="selected().includes(country.id)"
              [disabled]="selected().length >= max && !selected().includes(country.id)"
              (change)="toggle(country.id)"
            />
            <app-country-flag [code]="country.id" />
            <span class="min-w-0 flex-1 truncate">{{ label(country) }}</span>
            <code class="text-meta text-tl-muted">{{ country.id }}</code>
          </label>
        } @empty {
          <p class="text-sm text-tl-muted">{{ 'countries.search.noResults' | transloco }}</p>
        }
      </div>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button class="min-h-10 rounded-control px-4 text-sm text-tl-text" type="button" mat-dialog-close>
        {{ 'countries.comparison.cancel' | transloco }}
      </button>
      <button
        class="min-h-10 rounded-control bg-tl-action px-4 text-sm font-semibold text-tl-on-action disabled:opacity-50"
        type="button"
        [disabled]="selected().length < 2"
        (click)="confirm()"
      >
        {{ 'countries.comparison.compare' | transloco }}
      </button>
    </mat-dialog-actions>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountryComparisonDialog {
  private readonly data = inject<ComparisonDialogData>(MAT_DIALOG_DATA);
  private readonly language = inject(LanguageService);
  private readonly dialog = inject<MatDialogRef<CountryComparisonDialog, readonly string[]>>(MatDialogRef);
  protected readonly max = MAX_COMPARISON_COUNTRIES;
  protected readonly query = signal('');
  protected readonly selected = signal([...this.data.selected]);
  protected readonly shownCountries = computed(() => {
    const query = normalize(this.query().trim());
    return this.data.countries().filter((country) =>
      normalize(`${this.label(country)} ${country.name} ${country.id}`).includes(query));
  });

  protected label(country: Country): string {
    return countryDisplayName(country, this.language.language());
  }

  protected toggle(id: string): void {
    this.selected.update((selected) => selected.includes(id)
      ? selected.filter((entry) => entry !== id)
      : selected.length < this.max ? [...selected, id] : selected);
  }

  protected confirm(): void {
    if (this.selected().length >= 2) this.dialog.close(this.selected());
  }
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}
