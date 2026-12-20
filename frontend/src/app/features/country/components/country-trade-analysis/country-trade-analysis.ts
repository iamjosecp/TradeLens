import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LucideGlobe, LucideMap } from '@lucide/angular';

import type { Country } from '../../models/country';
import type { Product } from '../../../product/models/product';
import type { TradeAggregateSet } from '../../../trade/models/trade-aggregate-set';
import { TradeGlobe } from '../../../home/components/trade-globe/trade-globe';
import { ProductBreakdown } from '../../../dashboard/components/product-breakdown/product-breakdown';
import { TopPartners } from '../../../dashboard/components/top-partners/top-partners';
import { TradeFlowMap } from '../../../dashboard/components/trade-flow-map/trade-flow-map';
import { TradeTrendChart } from '../../../dashboard/components/trade-trend-chart/trade-trend-chart';

type GeographicView = 'map' | 'globe';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    LucideGlobe,
    LucideMap,
    ProductBreakdown,
    TopPartners,
    TradeFlowMap,
    TradeGlobe,
    TradeTrendChart,
    TranslocoPipe,
  ],
  selector: 'app-country-trade-analysis',
  templateUrl: './country-trade-analysis.html',
  host: { class: 'block min-w-0' },
})
export class CountryTradeAnalysis {
  readonly analysis = input<TradeAggregateSet | null>(null);
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly asPartner = input(false);
  readonly focusedCountryId = input<string | null>(null);
  readonly retry = output<void>();
  readonly countrySelected = output<string>();

  protected readonly geographicView = signal<GeographicView>('map');
  protected readonly hasRows = computed(() => {
    const analysis = this.analysis();
    return analysis !== null && [
      analysis.periods,
      analysis.partners,
      analysis.products,
      analysis.relationships,
    ].some((response) => response.content.length > 0);
  });
  protected readonly truncatedLimit = computed(() => {
    const analysis = this.analysis();
    if (!analysis) return null;
    return [analysis.periods, analysis.partners, analysis.products, analysis.relationships]
      .find((response) => response.truncated)?.limit ?? null;
  });

  protected selectGeographicView(view: GeographicView): void {
    this.geographicView.set(view);
  }
}
