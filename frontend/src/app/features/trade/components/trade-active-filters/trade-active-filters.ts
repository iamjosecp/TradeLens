import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LucideX } from '@lucide/angular';
import { TranslocoPipe } from '@jsverse/transloco';

import type { Country } from '../../../country/models/country';
import type { Product } from '../../../product/models/product';
import type { TradeObservationFilter } from '../../models/trade-observation-filter';

type TradeFilterKey = keyof TradeObservationFilter;

interface ActiveTradeFilter {
  readonly key: TradeFilterKey;
  readonly labelKey: string;
  readonly value: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideX, TranslocoPipe],
  selector: 'app-trade-active-filters',
  templateUrl: './trade-active-filters.html',
  host: { class: 'block' },
})
export class TradeActiveFilters {
  readonly filters = input<TradeObservationFilter>({});
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly filterRemoved = output<TradeFilterKey>();
  readonly filtersCleared = output<void>();

  protected readonly activeFilters = computed(() => {
    const filters = this.filters();
    const countries = new Map(this.countries().map((country) => [country.id, country.name]));
    const products = new Map(this.products().map((product) => [product.id, product.name]));
    const active: ActiveTradeFilter[] = [];

    if (filters.reporterId) {
      active.push({
        key: 'reporterId',
        labelKey: 'trade.filters.reporter',
        value: countryValue(filters.reporterId, countries),
      });
    }
    if (filters.reporterName) {
      active.push({
        key: 'reporterName',
        labelKey: 'trade.activeFilters.reporterName',
        value: filters.reporterName,
      });
    }
    if (filters.partnerId) {
      active.push({
        key: 'partnerId',
        labelKey: 'trade.filters.partner',
        value: countryValue(filters.partnerId, countries),
      });
    }
    if (filters.productId) {
      active.push({
        key: 'productId',
        labelKey: 'trade.filters.product',
        value: productValue(filters.productId, products),
      });
    }

    const stringFilters: readonly [
      key: TradeFilterKey,
      labelKey: string,
      value: string | undefined,
    ][] = [
      ['datasetCode', 'trade.filters.datasetCode', filters.datasetCode],
      ['flow', 'trade.filters.flowCode', filters.flow],
      ['frequency', 'trade.filters.frequencyCode', filters.frequency],
      ['indicator', 'trade.filters.indicatorCode', filters.indicator],
      ['from', 'trade.filters.from', filters.from],
      ['to', 'trade.filters.to', filters.to],
    ];
    for (const [key, labelKey, value] of stringFilters) {
      if (value) active.push({ key, labelKey, value });
    }

    if (filters.minValue !== undefined) {
      active.push({
        key: 'minValue',
        labelKey: 'trade.activeFilters.minimumValue',
        value: String(filters.minValue),
      });
    }
    if (filters.maxValue !== undefined) {
      active.push({
        key: 'maxValue',
        labelKey: 'trade.activeFilters.maximumValue',
        value: String(filters.maxValue),
      });
    }

    return active;
  });

  protected removeFilter(key: TradeFilterKey): void {
    this.filterRemoved.emit(key);
  }

  protected clearFilters(): void {
    this.filtersCleared.emit();
  }
}

function countryValue(id: string, countries: ReadonlyMap<string, string>): string {
  const name = countries.get(id);
  return name ? `${name} (${id})` : id;
}

function productValue(id: string, products: ReadonlyMap<string, string>): string {
  const name = products.get(id);
  return name ? `${id} · ${name}` : id;
}
