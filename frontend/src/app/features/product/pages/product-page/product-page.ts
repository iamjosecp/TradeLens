import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { catchError, distinctUntilChanged, map, of } from 'rxjs';

import type { Country } from '../../../country/models/country';
import { CountryService } from '../../../country/services/country.service';
import { ProductBreakdown } from '../../../dashboard/components/product-breakdown/product-breakdown';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import { TradeObservationService } from '../../../trade/services/trade-observation.service';
import type { Product } from '../../models/product';
import { ProductCatalog } from '../../components/product-catalog/product-catalog';
import { ProductComparison } from '../../components/product-comparison/product-comparison';
import { ProductOverview } from '../../components/product-overview/product-overview';
import { ProductSearch, matchesProduct } from '../../components/product-search/product-search';
import { ProductTradeAnalysis } from '../../components/product-trade-analysis/product-trade-analysis';
import { ProductExplorerFacade } from '../../services/product-explorer.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    ProductBreakdown,
    ProductCatalog,
    ProductComparison,
    ProductOverview,
    ProductSearch,
    ProductTradeAnalysis,
    RouterLink,
    TranslocoPipe,
  ],
  providers: [ProductExplorerFacade],
  selector: 'app-product-page',
  templateUrl: './product-page.html',
  host: { class: 'block' },
})
export class ProductPage {
  protected readonly facade = inject(ProductExplorerFacade);

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly view: 'catalog' | 'profile' | 'comparison' = this.route.snapshot.data['view'];
  protected readonly countries = signal<Country[]>([]);
  protected readonly search = signal('');
  protected readonly matchingProducts = computed(() => {
    const query = this.search().trim();
    return query ? this.facade.products().filter((product) => matchesProduct(product, query)) : this.facade.products();
  });
  protected readonly catalogBreakdown = this.view === 'catalog'
    ? toSignal(inject(TradeObservationService).getAggregates({}, 'PRODUCT', 500).pipe(
        map((data) => ({ data, failed: false })),
        catchError(() => of({ data: null, failed: true })),
      ))
    : null;

  protected readonly selectedCodes = signal<readonly [string, string]>(['', '']);
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly invalidRange = computed(
    () => !!this.fromDate() && !!this.toDate() && this.fromDate() > this.toDate(),
  );
  protected readonly incompatibleLevels = computed(() => {
    const [first, second] = this.selectedCodes();
    const hsCode = /^\d{2}(?:\d{2}){0,3}$/;
    return hsCode.test(first) && hsCode.test(second) && first.length !== second.length;
  });
  protected readonly validComparison = computed(() => {
    const [first, second] = this.selectedCodes();
    return !!first && !!second && first !== second && !this.invalidRange() && !this.incompatibleLevels();
  });
  private comparisonPeriod: TradeObservationFilter = {};
  private analysisPeriod: TradeObservationFilter = {};

  constructor() {
    inject(ViewportScroller).scrollToPosition([0, 0]);
    this.facade.loadProducts();
    if (this.view === 'catalog') return;

    inject(CountryService).getAll().pipe(
      catchError(() => of([])),
      takeUntilDestroyed(),
    ).subscribe((countries) => this.countries.set(countries));

    if (this.view === 'profile') {
      this.route.paramMap.pipe(
        map((params) => params.get('productId')),
        distinctUntilChanged(),
        takeUntilDestroyed(),
      ).subscribe((productId) => {
        this.facade.selectProduct(productId);
        this.retryTradeAnalysis();
      });
    } else {
      this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
        const [first = '', second = ''] = (params.get('compare') ?? '').split(',');
        this.selectedCodes.set([first, second]);
        this.fromDate.set(params.get('from') ?? '');
        this.toDate.set(params.get('to') ?? '');
        this.comparisonPeriod = { from: this.fromDate() || undefined, to: this.toDate() || undefined };
        this.facade.setComparisonProducts([first, second].filter(Boolean));
        if (this.validComparison()) this.retryComparison();
      });
    }
  }

  protected selectProduct(product: Product | null): void {
    if (product) void this.router.navigate(['/products', product.id]);
  }

  protected retryProducts(): void {
    this.facade.loadProducts();
  }

  protected retryProduct(): void {
    this.facade.selectProduct(this.facade.selectedProductId());
    this.retryTradeAnalysis();
  }

  protected loadTradeAnalysis(filters: TradeObservationFilter): void {
    this.analysisPeriod = filters;
    this.retryTradeAnalysis();
  }

  protected retryTradeAnalysis(): void {
    this.facade.loadTradeAnalysis(this.analysisPeriod);
  }

  protected setComparisonProduct(index: 0 | 1, product: Product | null): void {
    const codes: [string, string] = [...this.selectedCodes()];
    codes[index] = product?.id ?? '';
    this.selectedCodes.set(codes);
  }

  protected loadComparison(): void {
    if (!this.validComparison()) return;
    const queryParams = {
      compare: this.selectedCodes().join(','),
      from: this.fromDate() || null,
      to: this.toDate() || null,
    };
    void this.router.navigate([], { relativeTo: this.route, queryParams });
  }

  protected retryComparison(): void {
    this.facade.loadComparisonAggregates('PARTNER', this.comparisonPeriod);
  }
}
