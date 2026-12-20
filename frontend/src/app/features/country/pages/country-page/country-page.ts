import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, map, of } from 'rxjs';

import { LanguageService } from '../../../../core/services/language.service';
import { TradeFlowMap } from '../../../dashboard/components/trade-flow-map/trade-flow-map';
import { TradeObservationService } from '../../../trade/services/trade-observation.service';
import { CountryCatalog } from '../../components/country-catalog/country-catalog';
import { CountrySearch, matchesCountry } from '../../components/country-search/country-search';
import type { Country } from '../../models/country';
import { CountryExplorerFacade } from '../../services/country-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryCatalog, CountrySearch, TradeFlowMap, TranslocoPipe],
  providers: [CountryExplorerFacade],
  selector: 'app-country-page',
  templateUrl: './country-page.html',
  host: { class: 'block' },
})
export class CountryPage {
  protected readonly facade = inject(CountryExplorerFacade);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  protected readonly search = signal('');
  protected readonly matchingCountries = computed(() => {
    const query = this.search();
    return query
      ? this.facade.countries().filter((country) => matchesCountry(country, query, this.language.language()))
      : this.facade.countries();
  });
  protected readonly directoryMap = toSignal(
    inject(TradeObservationService).getAggregates({}, 'RELATIONSHIP', 500).pipe(
      map((data) => ({ data, failed: false })),
      catchError(() => of({ data: null, failed: true })),
    ),
  );

  constructor() {
    inject(ViewportScroller).scrollToPosition([0, 0]);
    this.facade.loadCountries();
  }

  protected selectCountry(country: Country | null): void {
    if (country) this.selectMappedCountry(country.id);
  }

  protected selectMappedCountry(code: string): void {
    void this.router.navigate(['/countries', code]);
  }
}
