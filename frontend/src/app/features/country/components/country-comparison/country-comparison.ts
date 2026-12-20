import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';

import { LanguageService } from '../../../../core/services/language.service';
import { ThemeService } from '../../../../core/services/theme.service';
import { CountryFlag } from '../../../../shared/country-flag/country-flag';
import { EChartsCanvas } from '../../../dashboard/components/echarts-canvas/echarts-canvas';
import { TradeSeriesPicker } from '../../../dashboard/components/trade-series-picker/trade-series-picker';
import type { TradeAggregate } from '../../../trade/models/trade-aggregate';
import type { CountryComparisonAggregates } from '../../services/country-explorer.facade';
import type { Country } from '../../models/country';
import { countryDisplayName } from '../../models/country-display-name';
import type { Product } from '../../../product/models/product';

interface ComparisonRow {
  readonly key: string;
  readonly label: string;
  readonly series: TradeAggregate;
  readonly values: (number | null)[];
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CountryFlag, EChartsCanvas, TradeSeriesPicker, TranslocoPipe],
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
  private readonly theme = inject(ThemeService);
  protected readonly chartSeriesKey = signal('');
  protected readonly rows = computed(() => this.makeRows());
  protected readonly comparableRows = computed(() => this.rows().filter(
    (row) => row.values.filter((value) => value !== null).length >= 2,
  ));
  protected readonly comparableSeries = computed(() => this.comparableRows().map(({ series }) => series));
  protected readonly chartOptions = computed<EChartsCoreOption>(() => {
    this.theme.theme();
    const rows = this.rows()
      .filter(({ series }) => this.chartSeriesKey() === JSON.stringify([
        series.datasetCode, series.frequency, series.flow, series.indicator,
      ]))
      .sort((left, right) => left.label.localeCompare(right.label));
    const overTime = rows[0]?.series.groupBy === 'PERIOD';
    const shown = overTime ? rows : rows.filter((row) => row.values.filter((value) => value !== null).length >= 2).slice(0, 10);
    const styles = getComputedStyle(document.documentElement);
    const color = (token: string) => styles.getPropertyValue(`--tl-${token}`).trim();
    return {
      color: ['primary', 'purple', 'blue', 'warning'].map(color),
      grid: { left: 18, right: 24, top: 45, bottom: 36, outerBoundsMode: 'same' },
      textStyle: { color: color('text') },
      tooltip: { trigger: 'axis', confine: true, valueFormatter: (value: number | null) => this.formatValue(value) },
      legend: { textStyle: { color: color('text') } },
      xAxis: {
        type: 'category',
        data: shown.map(({ series }) => series.period ?? series.productId ?? this.groupLabel(series)),
        axisLabel: { hideOverlap: true, color: color('muted') },
      },
      yAxis: { type: 'value', axisLabel: { color: color('muted') } },
      series: this.comparison()?.countryIds.map((id, index) => ({
        name: this.countryName(id),
        type: overTime ? 'line' : 'bar',
        data: shown.map(({ values }) => values[index] ?? null),
        connectNulls: false,
        barMaxWidth: 24,
      })),
    };
  });
  protected readonly isTruncated = computed(() =>
    this.comparison()?.responses.some((response) => response.truncated) ?? false,
  );

  protected countryName(id: string): string {
    const country = this.countries().find((candidate) => candidate.id === id);
    return country ? countryDisplayName(country, this.language.language()) : id;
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

  private makeRows(): ComparisonRow[] {
    const comparison = this.comparison();
    if (!comparison) return [];

    const aligned = new Map<string, ComparisonRow>();
    for (const [index, response] of comparison.responses.entries()) {
      for (const aggregate of response.content) {
        const key = comparisonKey(aggregate);
        const row = aligned.get(key) ?? {
          key, label: this.groupLabel(aggregate), series: aggregate,
          values: comparison.countryIds.map(() => null),
        };
        row.values[index] = aggregate.value;
        aligned.set(key, row);
      }
    }
    return [...aligned.values()];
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
