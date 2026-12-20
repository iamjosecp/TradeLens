import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { countryFlagUrl } from './country-flag-url';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-country-flag',
  host: { class: 'inline-flex shrink-0 align-middle', 'aria-hidden': 'true' },
  template: `
    @if (url(); as src) {
      <img class="h-3.5 w-5 rounded-[2px] object-cover" [src]="src" alt="" width="20" height="14" />
    }
  `,
})
export class CountryFlag {
  readonly code = input<string | null>(null);
  protected readonly url = computed(() => countryFlagUrl(this.code()));
}
