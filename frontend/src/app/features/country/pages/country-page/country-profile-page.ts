import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, distinctUntilChanged, map, of } from 'rxjs';

import { ProductService } from '../../../product/services/product.service';
import { CountryOverview } from '../../components/country-overview/country-overview';
import { CountryTradeAnalysis } from '../../components/country-trade-analysis/country-trade-analysis';
import { CountryExplorerFacade } from '../../services/country-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryOverview, CountryTradeAnalysis, RouterLink, TranslocoPipe],
  providers: [CountryExplorerFacade],
  selector: 'app-country-profile-page',
  templateUrl: './country-profile-page.html',
})
export class CountryProfilePage {
  protected readonly facade = inject(CountryExplorerFacade);
  private readonly router = inject(Router);
  protected readonly products = toSignal(inject(ProductService).getAll().pipe(catchError(() => of([]))), { initialValue: [] });
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly dateRangeInvalid = computed(
    () => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate(),
  );

  constructor() {
    const viewport = inject(ViewportScroller);
    inject(ActivatedRoute).paramMap.pipe(
      map((params) => params.get('countryId')),
      distinctUntilChanged(),
      takeUntilDestroyed(),
    ).subscribe((id) => {
      this.facade.selectCountry(id);
      this.loadTradeAnalysis();
      viewport.scrollToPosition([0, 0]);
    });
    this.facade.loadCountries();
  }

  protected selectMappedCountry(code: string): void {
    if (code !== this.facade.selectedCountryId()) void this.router.navigate(['/countries', code]);
  }

  protected retryCountry(): void {
    this.facade.selectCountry(this.facade.selectedCountryId());
    this.loadTradeAnalysis();
  }

  protected loadTradeAnalysis(): void {
    if (this.dateRangeInvalid()) return;
    this.facade.loadTradeAnalysis({ from: this.fromDate() || undefined, to: this.toDate() || undefined });
  }

  protected setFromDate(event: Event): void {
    this.fromDate.set((event.target as HTMLInputElement).value);
  }

  protected setToDate(event: Event): void {
    this.toDate.set((event.target as HTMLInputElement).value);
  }
}
