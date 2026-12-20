import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, map, of } from 'rxjs';

import { SidebarPanelContent } from '../../../../layouts/main-layout/sidebar-panel';
import { TradeFlowMap } from '../../../dashboard/components/trade-flow-map/trade-flow-map';
import { TradeObservationService } from '../../../trade/services/trade-observation.service';

import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import type { Country } from '../../models/country';
import { CountryCatalog } from '../../components/country-catalog/country-catalog';
import { CountryComparison } from '../../components/country-comparison/country-comparison';
import { CountryComparisonDialog } from '../../components/country-comparison/country-comparison-dialog';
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
    TradeFlowMap,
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
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly section = toSignal(this.route.fragment);
  protected readonly directoryMap = toSignal(
    inject(TradeObservationService).getAggregates({}, 'RELATIONSHIP', 500).pipe(
      map((data) => ({ data, failed: false })),
      catchError(() => of({ data: null, failed: true })),
    ),
  );
  private comparisonDialog?: MatDialogRef<CountryComparisonDialog, readonly string[]>;
  protected readonly comparisonDimension = signal<'PRODUCT' | 'PERIOD'>('PRODUCT');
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
        if (countryId) this.loadTradeAnalysis();
      }

      const comparisonIds = (params.get('compare') ?? '').split(',').filter(Boolean);
      if (comparisonIds.join(',') !== this.facade.comparisonCountryIds().join(',')) {
        this.facade.setComparisonCountries(comparisonIds);
      }
    });
    this.route.fragment.pipe(takeUntilDestroyed()).subscribe((fragment) => {
      if (fragment === 'comparison' && !this.comparisonDialog) this.openComparison();
    });
    this.destroyRef.onDestroy(() => this.comparisonDialog?.close());
  }

  selectCountry(country: Country | null): void {
    const countryId = country?.id ?? null;
    if (countryId === null && this.facade.selectedCountryId() === null) return;
    void this.router.navigate([], {
      relativeTo: this.route,
      fragment: countryId ? 'profile' : 'directory',
      queryParams: { country: countryId },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected selectMappedCountry(code: string): void {
    const country = this.facade.countries().find((item) => item.id === code);
    if (country) this.selectCountry(country);
  }

  retryCountries(): void {
    this.facade.loadCountries();
  }

  retryCountry(): void {
    this.facade.selectCountry(this.facade.selectedCountryId());
  }

  protected openComparison(): void {
    if (this.comparisonDialog) return;
    this.comparisonDialog = this.dialog.open<CountryComparisonDialog, unknown, readonly string[]>(CountryComparisonDialog, {
      width: '32rem',
      data: { countries: this.facade.countries, selected: this.facade.comparisonCountryIds() },
    });
    this.comparisonDialog.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((ids) => {
      this.comparisonDialog = undefined;
      if (ids) {
        this.facade.setComparisonCountries(ids);
        this.loadComparison();
      }
      void this.router.navigate([], {
        relativeTo: this.route,
        fragment: 'comparison-results',
        queryParams: { compare: this.facade.comparisonCountryIds().join(',') || null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      });
    });
  }

  protected setComparisonDimension(dimension: 'PRODUCT' | 'PERIOD'): void {
    this.comparisonDimension.set(dimension);
    this.loadComparison();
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
    this.facade.loadComparisonAggregates(this.comparisonDimension(), this.dateFilters());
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

  private dateFilters(): TradeObservationFilter {
    return {
      ...(this.fromDate() ? { from: this.fromDate() } : {}),
      ...(this.toDate() ? { to: this.toDate() } : {}),
    };
  }
}
