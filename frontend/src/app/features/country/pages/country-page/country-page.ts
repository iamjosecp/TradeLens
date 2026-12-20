import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, map, of } from 'rxjs';

import { LanguageService } from '../../../../core/services/language.service';
import { TopPartners } from '../../../dashboard/components/top-partners/top-partners';
import { TradeFlowMap } from '../../../dashboard/components/trade-flow-map/trade-flow-map';
import { TradeTrendChart } from '../../../dashboard/components/trade-trend-chart/trade-trend-chart';
import type { TradeAggregationDimension } from '../../../trade/models/trade-aggregate';
import { TradeObservationService } from '../../../trade/services/trade-observation.service';
import { CountryCatalog } from '../../components/country-catalog/country-catalog';
import { CountrySearch, matchesCountry } from '../../components/country-search/country-search';
import type { Country } from '../../models/country';
import { CountryExplorerFacade } from '../../services/country-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryCatalog, CountrySearch, TopPartners, TradeFlowMap, TradeTrendChart, TranslocoPipe],
  providers: [CountryExplorerFacade],
  selector: 'app-country-page',
  templateUrl: './country-page.html',
  host: { class: 'block' },
})
export class CountryPage {
  protected readonly facade = inject(CountryExplorerFacade);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly trades = inject(TradeObservationService);
  protected readonly search = signal('');
  protected readonly matchingCountries = computed(() => {
    const query = this.search();
    return query
      ? this.facade.countries().filter((country) => matchesCountry(country, query, this.language.language()))
      : this.facade.countries();
  });
  protected readonly directoryMap = this.loadAggregate('RELATIONSHIP');
  protected readonly directoryTrend = this.loadAggregate('PERIOD');
  protected readonly directoryPartners = this.loadAggregate('PARTNER');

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

  private loadAggregate(dimension: TradeAggregationDimension) {
    return toSignal(this.trades.getAggregates({}, dimension, 500).pipe(
      map((data) => ({ data, failed: false })),
      catchError(() => of({ data: null, failed: true })),
    ));
  }
}
