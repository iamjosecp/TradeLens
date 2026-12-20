import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { SidebarPanelContent } from '../../../../layouts/main-layout/sidebar-panel';

import type { TradeAggregationDimension } from '../../../trade/models/trade-aggregate';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import type { Country } from '../../models/country';
import { CountryCatalog } from '../../components/country-catalog/country-catalog';
import { CountryComparison } from '../../components/country-comparison/country-comparison';
import { CountryOverview } from '../../components/country-overview/country-overview';
import { CountrySearch } from '../../components/country-search/country-search';
import { CountryTradeAnalysis } from '../../components/country-trade-analysis/country-trade-analysis';
import { CountryExplorerFacade } from '../../services/country-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SidebarPanelContent,
    CountryCatalog,
    CountryComparison,
    CountryOverview,
    CountrySearch,
    CountryTradeAnalysis,
    TranslocoPipe,
  ],
  selector: 'app-country-page',
  templateUrl: './country-page.html',
  host: { class: 'block' },
})
export class CountryPage {
  readonly facade = inject(CountryExplorerFacade);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly dateRangeInvalid = computed(
    () => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate(),
  );

  constructor() {
    this.facade.loadCountries();
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const countryId = params.get('country');
      if (countryId !== this.facade.selectedCountryId()) {
        this.facade.selectCountry(countryId);
      }

      const comparisonIds = (params.get('compare') ?? '').split(',').filter(Boolean);
      if (comparisonIds.join(',') !== this.facade.comparisonCountryIds().join(',')) {
        this.facade.setComparisonCountries(comparisonIds);
      }
    });
  }

  selectCountry(country: Country | null): void {
    const countryId = country?.id ?? null;
    this.facade.selectCountry(countryId);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { country: countryId },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  retryCountries(): void {
    this.facade.loadCountries();
  }

  retryCountry(): void {
    this.facade.selectCountry(this.facade.selectedCountryId());
  }

  setComparisonCountry(index: 0 | 1, event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    const next = [...this.facade.comparisonCountryIds()];
    if (id) {
      next[index] = id;
    } else {
      next.splice(index, 1);
    }
    const unique = [...new Set(next)];
    this.facade.setComparisonCountries(unique);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { compare: unique.length ? unique.join(',') : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  loadTradeAnalysis(): void {
    if (this.dateRangeInvalid() || this.facade.selectedCountryId() === null) return;
    this.facade.loadTradeAnalysis(this.dateFilters());
  }

  retryTradeAnalysis(): void {
    this.facade.loadTradeAnalysis(this.dateFilters());
  }

  loadComparison(): void {
    if (this.dateRangeInvalid()) return;
    this.facade.loadComparisonAggregates('PRODUCT', this.dateFilters());
  }

  retryComparison(): void {
    this.loadComparison();
  }

  protected setFromDate(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
  }

  protected setToDate(event: Event): void {
    this.toDate.set((event.target as HTMLInputElement).value);
  }

  protected setSelectedComparison(index: 0 | 1): string {
    return this.facade.comparisonCountryIds()[index] ?? '';
  }

  private dateFilters(): TradeObservationFilter {
    return {
      ...(this.fromDate() ? { from: this.fromDate() } : {}),
      ...(this.toDate() ? { to: this.toDate() } : {}),
    };
  }
}
