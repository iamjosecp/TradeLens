import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatDialog, type MatDialogRef } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, of } from 'rxjs';

import { ProductService } from '../../../product/services/product.service';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import { CountryComparison } from '../../components/country-comparison/country-comparison';
import { CountryComparisonDialog } from '../../components/country-comparison/country-comparison-dialog';
import { CountryExplorerFacade } from '../../services/country-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryComparison, TranslocoPipe],
  providers: [CountryExplorerFacade],
  selector: 'app-country-comparison-page',
  templateUrl: './country-comparison-page.html',
})
export class CountryComparisonPage {
  protected readonly facade = inject(CountryExplorerFacade);
  protected readonly products = toSignal(inject(ProductService).getAll().pipe(catchError(() => of([]))), { initialValue: [] });
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private comparisonDialog?: MatDialogRef<CountryComparisonDialog, readonly string[]>;
  protected readonly comparisonDimension = signal<'PRODUCT' | 'PERIOD'>('PRODUCT');
  protected readonly perspective = signal<'reporterId' | 'partnerId'>('reporterId');
  protected readonly dateRangeInvalid = signal(false);
  private period: TradeObservationFilter = {};

  constructor() {
    this.facade.loadCountries();
    inject(ViewportScroller).scrollToPosition([0, 0]);
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      this.facade.setComparisonCountries((params.get('compare') ?? '').split(',').filter(Boolean));
      this.loadComparison();
    });
    if (this.facade.comparisonCountryIds().length < 2) this.openComparison();
    this.destroyRef.onDestroy(() => this.comparisonDialog?.close());
  }

  protected openComparison(): void {
    if (this.comparisonDialog) return;
    this.comparisonDialog = this.dialog.open<CountryComparisonDialog, unknown, readonly string[]>(CountryComparisonDialog, {
      width: '32rem',
      data: { countries: this.facade.countries, selected: this.facade.comparisonCountryIds() },
    });
    this.comparisonDialog.afterClosed().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((ids) => {
      this.comparisonDialog = undefined;
      if (!ids || ids.join(',') === this.facade.comparisonCountryIds().join(',')) return;
      void this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { compare: ids.join(',') },
      });
    });
  }

  protected setComparisonDimension(dimension: 'PRODUCT' | 'PERIOD'): void {
    this.comparisonDimension.set(dimension);
    this.loadComparison();
  }

  protected loadComparison(): void {
    this.facade.loadComparisonAggregates(this.comparisonDimension(), this.period, 100, this.perspective());
  }

  protected selectPerspective(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.perspective.set(value === 'partnerId' ? 'partnerId' : 'reporterId');
    this.loadComparison();
  }

  protected applyPeriod(event: Event, from: string, to: string): void {
    event.preventDefault();
    const invalid = !!from && !!to && from > to;
    this.dateRangeInvalid.set(invalid);
    if (invalid) return;
    this.period = { from: from || undefined, to: to || undefined };
    this.loadComparison();
  }
}
