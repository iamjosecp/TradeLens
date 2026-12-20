import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import { SidebarPanelContent } from '../../../../layouts/main-layout/sidebar-panel';
import { catchError, forkJoin, of } from 'rxjs';

import type { Country } from '../../../country/models/country';
import { CountryService } from '../../../country/services/country.service';
import type { Product } from '../../../product/models/product';
import { ProductService } from '../../../product/services/product.service';
import { TradeActiveFilters } from '../../../trade/components/trade-active-filters/trade-active-filters';
import { TradeFilters } from '../../../trade/components/trade-filters/trade-filters';
import type { TradeObservationFilter } from '../../../trade/models/trade-observation-filter';
import { TradeGlobe } from '../../../home/components/trade-globe/trade-globe';
import { DashboardViewSelector } from '../../components/dashboard-view-selector/dashboard-view-selector';
import { ProductBreakdown } from '../../components/product-breakdown/product-breakdown';
import { TopPartners } from '../../components/top-partners/top-partners';
import { TradeFlowMap } from '../../components/trade-flow-map/trade-flow-map';
import { TradeTrendChart } from '../../components/trade-trend-chart/trade-trend-chart';
import { DashboardFacade } from '../../services/dashboard.facade';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    SidebarPanelContent,
    DashboardViewSelector,
    ProductBreakdown,
    TopPartners,
    TradeActiveFilters,
    TradeFilters,
    TradeFlowMap,
    TradeGlobe,
    TradeTrendChart,
    TranslocoPipe,
  ],
  selector: 'app-dashboard-page',
  templateUrl: './dashboard-page.html',
  host: { class: 'block' },
})
export class DashboardPage {
  readonly facade = inject(DashboardFacade);

  private readonly countryService = inject(CountryService);
  private readonly productService = inject(ProductService);
  private readonly language = inject(LanguageService);

  protected readonly countries = signal<Country[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly catalogsLoading = signal(true);
  protected readonly catalogsError = signal(false);
  protected readonly coverage = computed(() => {
    const data = this.facade.data();
    if (!data) return [];
    const relationships = data.relationships.content;
    const formatter = new Intl.NumberFormat(this.language.language() === 'es' ? 'es-ES' : 'en-GB');
    return [
      { key: 'economies', codes: relationships.flatMap(({ reporterId, partnerId }) => [reporterId, partnerId]) },
      { key: 'products', codes: data.products.content.map(({ productId }) => productId) },
      { key: 'periods', codes: data.periods.content.map(({ period }) => period) },
    ].map(({ key, codes }) => {
      const count = new Set(codes.filter(Boolean)).size;
      return { key, value: count ? formatter.format(count) : '—' };
    });
  });

  constructor() {
    this.loadCatalogs();
    this.facade.load();
  }

  applyFilters(filters: TradeObservationFilter): void {
    this.facade.applyFilters(filters);
  }

  resetFilters(): void {
    this.facade.resetFilters();
  }

  protected removeFilter(key: keyof TradeObservationFilter): void {
    const filters = { ...this.facade.filters() };
    delete filters[key];
    this.applyFilters(filters);
  }

  selectReporter(reporterId: string): void {
    this.facade.applyFilters({ ...this.facade.filters(), reporterId });
  }

  selectPartner(partnerId: string): void {
    this.facade.applyFilters({ ...this.facade.filters(), partnerId: partnerId || undefined });
  }

  selectProduct(productId: string): void {
    this.facade.applyFilters({ ...this.facade.filters(), productId: productId || undefined });
  }

  retryCatalogs(): void {
    this.loadCatalogs();
  }

  private loadCatalogs(): void {
    this.catalogsLoading.set(true);
    this.catalogsError.set(false);
    forkJoin({ countries: this.countryService.getAll(), products: this.productService.getAll() })
      .pipe(
        catchError(() => {
          this.catalogsError.set(true);
          return of({ countries: [], products: [] });
        }),
        takeUntilDestroyed(),
      )
      .subscribe(({ countries, products }) => {
        this.countries.set(countries);
        this.products.set(products);
        this.catalogsLoading.set(false);
      });
  }
}
