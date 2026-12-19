import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import type { EChartsCoreOption } from 'echarts/core';

import { LanguageService } from '../../../../core/services/language.service';
import { ThemeService } from '../../../../core/services/theme.service';
import type { TradeAggregate, TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import { EChartsCanvas } from '../echarts-canvas/echarts-canvas';
import { TradeSeriesPicker } from '../trade-series-picker/trade-series-picker';
import { aggregateSeriesFor, rowsForAggregateSeries } from '../../models/aggregate-series';

export interface TradeTrendPoint {
  readonly period: string;
  readonly value: number;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EChartsCanvas, TradeSeriesPicker, TranslocoPipe],
  selector: 'app-trade-trend-chart',
  templateUrl: './trade-trend-chart.html',
  host: { class: 'block min-w-0' },
})
export class TradeTrendChart {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly loading = input(false);
  readonly hasError = input(false);

  protected readonly seriesKey = signal('');

  private readonly themeService = inject(ThemeService);
  private readonly languageService = inject(LanguageService);

  protected readonly rows = computed(() => {
    const response = this.response();
    return response && this.seriesKey()
      ? trendPointsForSeries(response.content, this.seriesKey())
      : [];
  });
  protected readonly chartOptions = computed(() => {
    this.themeService.theme();
    return tradeTrendOptions(
      this.rows(),
      this.seriesLabel(),
      this.frequency(),
      this.languageService.language(),
      this.token('--tl-primary', '#245bd8'),
      this.token('--tl-text', '#14213a'),
      this.token('--tl-border', '#dfe5ef'),
      this.token('--tl-muted', '#617088'),
    );
  });

  protected readonly seriesRows = computed(() => (this.response() ? this.response()!.content : []));

  protected readonly isTruncated = computed(() => this.response()?.truncated ?? false);

  protected seriesLabel(): string {
    const options = aggregateSeriesFor(this.seriesRows());
    return (
      options.find((series) => series.key === this.seriesKey())?.label ?? options[0]?.label ?? ''
    );
  }

  protected frequency(): string {
    const options = aggregateSeriesFor(this.seriesRows());
    return (
      options.find((series) => series.key === this.seriesKey())?.frequency ??
      options[0]?.frequency ??
      ''
    );
  }

  private token(name: string, fallback: string): string {
    return typeof document === 'undefined'
      ? fallback
      : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }
}

export function trendPointsForSeries(
  rows: readonly TradeAggregate[],
  seriesKey: string,
): TradeTrendPoint[] {
  return rowsForAggregateSeries(rows, seriesKey)
    .filter((row) => row.groupBy === 'PERIOD' && row.period !== null)
    .sort((left, right) => left.period!.localeCompare(right.period!))
    .map((row) => ({ period: row.period!, value: row.value }));
}

function tradeTrendOptions(
  points: readonly TradeTrendPoint[],
  seriesName: string,
  frequency: string,
  language: string,
  accent: string,
  text: string,
  border: string,
  muted: string,
): EChartsCoreOption {
  const locale = language === 'es' ? 'es-ES' : 'en-GB';
  const values = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const formatPeriod = (period: string): string => {
    const date = new Date(`${period}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return period;
    const options: Intl.DateTimeFormatOptions =
      frequency.toUpperCase() === 'M'
        ? { month: 'short', year: '2-digit', timeZone: 'UTC' }
        : { year: 'numeric', timeZone: 'UTC' };
    return new Intl.DateTimeFormat(locale, options).format(date);
  };

  return {
    aria: { enabled: true, description: `${seriesName}, ${points.length} periods` },
    animationDuration: 180,
    color: [accent],
    grid: { left: 58, right: 20, top: 24, bottom: 36 },
    tooltip: { trigger: 'axis', confine: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: points.map((point) => formatPeriod(point.period)),
      axisLabel: { color: muted, hideOverlap: true },
      axisLine: { lineStyle: { color: border } },
    },
    yAxis: {
      type: 'value',
      axisLabel: { color: muted, formatter: (value: number) => values.format(value) },
      splitLine: { lineStyle: { color: border, type: 'dashed' } },
    },
    series: [
      {
        type: 'line',
        name: seriesName,
        data: points.map((point) => point.value),
        showSymbol: points.length < 36,
        symbolSize: 6,
        connectNulls: false,
        lineStyle: { width: 2 },
        itemStyle: { color: accent },
      },
    ],
    textStyle: { color: text },
  };
}
