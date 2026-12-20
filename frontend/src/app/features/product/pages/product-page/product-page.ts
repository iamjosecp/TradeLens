import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

import { SidebarPanelContent } from '../../../../layouts/main-layout/sidebar-panel';
import { catchError, of } from 'rxjs';

import type { Country } from '../../../country/models/country';
import { CountryService } from '../../../country/services/country.service';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import type { Product } from '../../models/product';
import { ProductCatalog } from '../../components/product-catalog/product-catalog';
import { ProductComparison } from '../../components/product-comparison/product-comparison';
import { ProductOverview } from '../../components/product-overview/product-overview';
import { ProductSearch } from '../../components/product-search/product-search';
import { ProductTradeAnalysis } from '../../components/product-trade-analysis/product-trade-analysis';
import { ProductExplorerFacade } from '../../services/product-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SidebarPanelContent,
    ProductCatalog,
    ProductComparison,
    ProductOverview,
    ProductSearch,
    ProductTradeAnalysis,
    TranslocoPipe,
  ],
  selector: 'app-product-page',
  templateUrl: './product-page.html',
  host: { class: 'block' },
})
export class ProductPage {
  readonly facade = inject(ProductExplorerFacade);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly countryService = inject(CountryService);
  protected readonly countries = signal<Country[]>([]);
  protected readonly comparisonDateFilters = signal<TradeObservationFilter>({});

  protected readonly firstComparisonProduct = computed(
    () => this.facade.comparisonProductIds()[0] ?? '',
  );
  protected readonly secondComparisonProduct = computed(
    () => this.facade.comparisonProductIds()[1] ?? '',
  );

  constructor() {
    this.facade.loadProducts();
    this.countryService
      .getAll()
      .pipe(
        catchError(() => of([])),
        takeUntilDestroyed(),
      )
      .subscribe((countries) => this.countries.set(countries));

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const productId = params.get('product');
      if (productId !== this.facade.selectedProductId()) {
        this.facade.selectProduct(productId);
      }

      const comparisonIds = (params.get('compare') ?? '').split(',').filter(Boolean).slice(0, 2);
      if (comparisonIds.join(',') !== this.facade.comparisonProductIds().join(',')) {
        this.facade.setComparisonProducts(comparisonIds);
      }
    });
  }

  selectProduct(product: Product | null): void {
    const productId = product?.id ?? null;
    this.facade.selectProduct(productId);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { product: productId },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  retryProducts(): void {
    this.facade.loadProducts();
  }

  retryProduct(): void {
    this.facade.selectProduct(this.facade.selectedProductId());
  }

  loadTradeAnalysis(filters: TradeObservationFilter): void {
    this.comparisonDateFilters.set(filters);
    this.facade.loadTradeAnalysis(filters);
  }

  retryTradeAnalysis(): void {
    this.facade.loadTradeAnalysis(this.comparisonDateFilters());
  }

  setComparisonProduct(index: 0 | 1, product: Product | null): void {
    const ids = [this.firstComparisonProduct(), this.secondComparisonProduct()];
    ids[index] = product?.id ?? '';
    const uniqueIds = [...new Set(ids.filter(Boolean))];
    this.facade.setComparisonProducts(uniqueIds);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { compare: uniqueIds.length ? uniqueIds.join(',') : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  loadComparison(): void {
    this.facade.loadComparisonAggregates('PARTNER', this.comparisonDateFilters());
  }

  retryComparison(): void {
    this.loadComparison();
  }
}
