import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';

import { LanguageService } from '../../../../core/services/language.service';
import { ThemeService } from '../../../../core/services/theme.service';
import type { Product } from '../../../product/models/product';
import type { TradeAggregate, TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import { rowsForAggregateSeries } from '../../models/aggregate-series';
import { EChartsCanvas } from '../echarts-canvas/echarts-canvas';
import { TradeSeriesPicker } from '../trade-series-picker/trade-series-picker';

type ProductAggregate = TradeAggregate & { readonly productId: string };

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EChartsCanvas, TradeSeriesPicker, TranslocoPipe],
  selector: 'app-product-breakdown',
  templateUrl: './product-breakdown.html',
  host: { class: 'block min-w-0' },
})
export class ProductBreakdown {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly products = input<readonly Product[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly selectedProductId = input<string>();
  readonly productSelected = output<string>();

  protected readonly seriesKey = signal('');
  protected readonly filterOptions = computed(() => {
    const ids = this.products().map(({ id }) => id);
    const selected = this.selectedProductId();
    if (selected && !ids.includes(selected)) ids.push(selected);
    return ids;
  });

  private readonly themeService = inject(ThemeService);
  private readonly languageService = inject(LanguageService);

  protected readonly rows = computed(() => {
    const response = this.response();
    return response && this.seriesKey()
      ? productRowsForSeries(response.content, this.seriesKey()).slice(0, 10)
      : [];
  });
  protected readonly chartOptions = computed(() => {
    this.themeService.theme();
    return productOptions(
      this.rows(),
      this.products(),
      this.languageService.language(),
      this.token('--tl-blue', '#36a1e8'),
      this.token('--tl-text', '#14213a'),
      this.token('--tl-border', '#dfe5ef'),
      this.token('--tl-muted', '#617088'),
    );
  });
  protected readonly chartAriaCount = computed(() => this.rows().length);
  protected readonly isTruncated = computed(() => this.response()?.truncated ?? false);

  protected productLabel(id: string): string {
    const product = this.products().find((candidate) => candidate.id === id);
    return product ? `${product.name} (${product.id})` : id;
  }

  protected selectProduct(event: Event): void {
    this.productSelected.emit((event.target as HTMLSelectElement).value);
  }

  private token(name: string, fallback: string): string {
    return typeof document === 'undefined'
      ? fallback
      : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }
}

export function productRowsForSeries(
  rows: readonly TradeAggregate[],
  seriesKey: string,
): ProductAggregate[] {
  return rowsForAggregateSeries(rows, seriesKey).filter(
    (row): row is ProductAggregate => row.groupBy === 'PRODUCT' && row.productId !== null,
  );
}

function productOptions(
  rows: readonly ProductAggregate[],
  products: readonly Product[],
  language: string,
  accent: string,
  text: string,
  border: string,
  muted: string,
): EChartsCoreOption {
  const locale = language === 'es' ? 'es-ES' : 'en-GB';
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const label = (id: string): string => {
    const product = products.find((candidate) => candidate.id === id);
    return product ? `${product.name} · ${product.id}` : id;
  };

  return {
    animationDuration: 180,
    color: [accent],
    grid: { left: 152, right: 22, top: 8, bottom: 24 },
    tooltip: { trigger: 'axis', confine: true },
    xAxis: {
      type: 'value',
      axisLabel: { color: muted, formatter: (value: number) => formatter.format(value) },
      splitLine: { lineStyle: { color: border, type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: rows.map((row) => label(row.productId)),
      axisLabel: { color: text, width: 140, overflow: 'truncate' },
      axisLine: { lineStyle: { color: border } },
    },
    series: [
      {
        type: 'bar',
        data: rows.map((row) => row.value),
        barMaxWidth: 18,
        itemStyle: { borderRadius: [0, 3, 3, 0] },
      },
    ],
    textStyle: { color: text },
  };
}
