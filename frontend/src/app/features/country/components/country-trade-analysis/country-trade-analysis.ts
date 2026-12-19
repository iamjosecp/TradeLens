import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import type { TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import type { Country } from '../../models/country';
import type { Product } from '../../../product/models/product';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-country-trade-analysis',
  templateUrl: './country-trade-analysis.html',
  host: { class: 'block' },
})
export class CountryTradeAnalysis {
  readonly aggregates = input<TradeAggregateResponse | null>(null);
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly retry = output<void>();

  private readonly language = inject(LanguageService);
  protected readonly hasRows = computed(() => (this.aggregates()?.content.length ?? 0) > 0);

  protected groupLabel(row: TradeAggregateResponse['content'][number]): string {
    switch (row.groupBy) {
      case 'PARTNER': return this.countryLabel(row.partnerId);
      case 'PRODUCT': return this.productLabel(row.productId);
      case 'PERIOD': return row.period ?? '—';
      case 'REPORTER': return this.countryLabel(row.reporterId);
      case 'RELATIONSHIP':
        return `${this.countryLabel(row.reporterId)} → ${this.countryLabel(row.partnerId)}`;
    }
  }

  protected formatValue(value: number): string {
    const locale = this.language.language() === 'es' ? 'es-ES' : 'en-GB';
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  }

  private countryLabel(id: string | null): string {
    if (id === null) return '—';
    return this.countries().find((country) => country.id === id)?.name ?? id;
  }

  private productLabel(id: string | null): string {
    if (id === null) return '—';
    const product = this.products().find((candidate) => candidate.id === id);
    return product ? `${product.name} (${product.id})` : id;
  }
}
