import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import type { CountryComparisonAggregates } from '../../services/country-explorer.facade';
import type { Country } from '../../models/country';
import type { Product } from '../../../product/models/product';

interface ComparisonRow {
  readonly key: string;
  readonly label: string;
  readonly left: TradeAggregate | null;
  readonly right: TradeAggregate | null;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe],
  selector: 'app-country-comparison',
  templateUrl: './country-comparison.html',
  host: { class: 'block' },
})
export class CountryComparison {
  readonly comparison = input<CountryComparisonAggregates | null>(null);
  readonly countries = input<readonly Country[]>([]);
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly retry = output<void>();

  private readonly language = inject(LanguageService);
  protected readonly rows = computed(() => this.makeRows());
  protected readonly isTruncated = computed(() =>
    this.comparison()?.responses.some((response) => response.truncated) ?? false,
  );

  protected countryName(id: string): string {
    return this.countries().find((country) => country.id === id)?.name ?? id;
  }

  protected groupLabel(aggregate: TradeAggregate): string {
    switch (aggregate.groupBy) {
      case 'PARTNER': return this.countryName(aggregate.partnerId ?? '—');
      case 'PRODUCT': return this.productName(aggregate.productId);
      case 'PERIOD': return aggregate.period ?? '—';
      case 'REPORTER': return this.countryName(aggregate.reporterId ?? '—');
      case 'RELATIONSHIP': return this.countryName(aggregate.partnerId ?? '—');
    }
  }

  protected formatValue(value: number | null): string {
    if (value === null) return '—';
    const locale = this.language.language() === 'es' ? 'es-ES' : 'en-GB';
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  }

  protected countryAt(index: 0 | 1): string {
    const id = this.comparison()?.countryIds[index];
    return id ? this.countryName(id) : '';
  }

  private makeRows(): ComparisonRow[] {
    const comparison = this.comparison();
    if (!comparison) return [];

    const aligned = new Map<string, { label: string; left: TradeAggregate | null; right: TradeAggregate | null }>();
    for (const [index, response] of comparison.responses.entries()) {
      for (const aggregate of response.content) {
        const key = comparisonKey(aggregate);
        const row = aligned.get(key) ?? { label: this.groupLabel(aggregate), left: null, right: null };
        if (index === 0) {
          row.left = aggregate;
        } else {
          row.right = aggregate;
        }
        aligned.set(key, row);
      }
    }
    return [...aligned].map(([key, row]) => ({ key, ...row }));
  }

  private productName(id: string | null): string {
    if (id === null) return '—';
    const product = this.products().find((candidate) => candidate.id === id);
    return product ? `${product.name} (${product.id})` : id;
  }
}

function comparisonKey(aggregate: TradeAggregate): string {
  let member: string | null = null;
  switch (aggregate.groupBy) {
    case 'PARTNER': member = aggregate.partnerId;
      break;
    case 'PRODUCT': member = aggregate.productId;
      break;
    case 'PERIOD': member = aggregate.period;
      break;
    case 'REPORTER': member = null;
      break;
    case 'RELATIONSHIP': member = aggregate.partnerId;
      break;
  }
  return JSON.stringify([
    aggregate.groupBy,
    aggregate.datasetCode,
    aggregate.frequency,
    aggregate.flow,
    aggregate.indicator,
    member,
  ]);
}
