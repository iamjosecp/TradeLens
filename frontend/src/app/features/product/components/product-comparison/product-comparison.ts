import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { LanguageService } from '../../../../core/services/language.service';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';
import type { Country } from '../../../country/models/country';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import type { ProductComparisonAggregates } from '../../services/product-explorer.facade';
import type { Product } from '../../models/product';

interface ComparisonRow {
  readonly key: string;
  readonly partnerId: string;
  readonly left: TradeAggregate | null;
  readonly right: TradeAggregate | null;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, TranslocoPipe],
  selector: 'app-product-comparison',
  templateUrl: './product-comparison.html',
  host: { class: 'block' },
})
export class ProductComparison {
  readonly comparison = input<ProductComparisonAggregates | null>(null);
  readonly products = input<readonly Product[]>([]);
  readonly countries = input<readonly Country[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly retry = output<void>();

  private readonly language = inject(LanguageService);
  protected readonly rows = computed(() => this.makeRows());
  protected readonly isTruncated = computed(
    () => this.comparison()?.responses.some((response) => response.truncated) ?? false,
  );

  protected productLabel(index: 0 | 1): string {
    const id = this.comparison()?.productIds[index];
    if (!id) return '';
    const product = this.products().find((candidate) => candidate.id === id);
    return product ? `${product.name} (${product.id})` : id;
  }

  protected partnerName(id: string): string {
    return this.countries().find((country) => country.id === id)?.name ?? id;
  }

  protected formatValue(value: number | null): string {
    if (value === null) return '—';
    const locale = this.language.language() === 'es' ? 'es-ES' : 'en-GB';
    return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  }

  protected relativeWidth(value: number, comparison: number | undefined): number | null {
    if (comparison === undefined || value < 0 || comparison < 0) return null;
    const maximum = Math.max(value, comparison);
    return maximum ? value / maximum * 100 : null;
  }

  private makeRows(): ComparisonRow[] {
    const comparison = this.comparison();
    if (!comparison) return [];

    const aligned = new Map<string, { partnerId: string; left: TradeAggregate | null; right: TradeAggregate | null }>();
    for (const [index, response] of comparison.responses.entries()) {
      for (const aggregate of response.content) {
        const key = comparisonKey(aggregate);
        const row = aligned.get(key) ?? {
          partnerId: aggregate.partnerId ?? '—',
          left: null,
          right: null,
        };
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
}

function comparisonKey(aggregate: TradeAggregate): string {
  return JSON.stringify([
    aggregate.groupBy,
    aggregate.datasetCode,
    aggregate.frequency,
    aggregate.flow,
    aggregate.indicator,
    aggregate.partnerId,
  ]);
}
