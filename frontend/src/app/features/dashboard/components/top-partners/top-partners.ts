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
import { countryFlagUrl } from '../../../../shared/country-flag/country-flag-url';
import type { Country } from '../../../country/models/country';
import type { TradeAggregate, TradeAggregateResponse } from '../../../trade/models/trade-aggregate';
import { rowsForAggregateSeries } from '../../models/aggregate-series';
import { EChartsCanvas } from '../echarts-canvas/echarts-canvas';
import { TradeSeriesPicker } from '../trade-series-picker/trade-series-picker';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [EChartsCanvas, TradeSeriesPicker, TranslocoPipe],
  selector: 'app-top-partners',
  templateUrl: './top-partners.html',
  host: { class: 'block min-w-0' },
})
export class TopPartners {
  readonly response = input<TradeAggregateResponse | null>(null);
  readonly countries = input<readonly Country[]>([]);
  readonly loading = input(false);
  readonly hasError = input(false);
  readonly selectedPartnerId = input<string>();
  readonly partnerSelected = output<string>();

  protected readonly seriesKey = signal('');
  protected readonly filterOptions = computed(() => {
    const ids = this.countries().map(({ id }) => id);
    const selected = this.selectedPartnerId();
    if (selected && !ids.includes(selected)) ids.push(selected);
    return ids;
  });

  private readonly themeService = inject(ThemeService);
  private readonly languageService = inject(LanguageService);

  protected readonly rows = computed(() => {
    const response = this.response();
    return response && this.seriesKey()
      ? partnerRowsForSeries(response.content, this.seriesKey()).slice(0, 10)
      : [];
  });
  protected readonly chartOptions = computed(() => {
    this.themeService.theme();
    return partnerOptions(
      this.rows(),
      this.countries(),
      this.languageService.language(),
      this.token('--tl-purple', '#8259db'),
      this.token('--tl-text', '#14213a'),
      this.token('--tl-border', '#dfe5ef'),
      this.token('--tl-muted', '#617088'),
    );
  });
  protected readonly isTruncated = computed(() => this.response()?.truncated ?? false);

  protected readonly chartAriaLabel = computed(() => this.rows().length);

  protected partnerLabel(id: string): string {
    return this.countries().find((country) => country.id === id)?.name ?? id;
  }

  protected selectPartner(event: Event): void {
    this.partnerSelected.emit((event.target as HTMLSelectElement).value);
  }

  private token(name: string, fallback: string): string {
    return typeof document === 'undefined'
      ? fallback
      : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
  }
}

export function partnerRowsForSeries(
  rows: readonly TradeAggregate[],
  seriesKey: string,
): (TradeAggregate & { readonly partnerId: string })[] {
  return rowsForAggregateSeries(rows, seriesKey).filter(
    (row): row is TradeAggregate & { readonly partnerId: string } =>
      row.groupBy === 'PARTNER' && row.partnerId !== null,
  );
}

function partnerOptions(
  rows: readonly TradeAggregate[],
  countries: readonly Country[],
  language: string,
  accent: string,
  text: string,
  border: string,
  muted: string,
): EChartsCoreOption {
  const locale = language === 'es' ? 'es-ES' : 'en-GB';
  const formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
  const flagLabels = rows.map((row) => countryFlagUrl(row.partnerId));
  const flagStyles = Object.fromEntries(
    flagLabels.flatMap((image, index) =>
      image ? [[`flag${index}`, { backgroundColor: { image }, width: 18, height: 13 }]] : [],
    ),
  );
  return {
    animationDuration: 180,
    color: [accent],
    grid: { left: 114, right: 22, top: 8, bottom: 24 },
    tooltip: { trigger: 'axis', confine: true },
    xAxis: {
      type: 'value',
      axisLabel: { color: muted, formatter: (value: number) => formatter.format(value) },
      splitLine: { lineStyle: { color: border, type: 'dashed' } },
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: rows.map(
        (row) => countries.find((country) => country.id === row.partnerId)?.name ?? row.partnerId,
      ),
      axisLabel: {
        color: text,
        width: 104,
        overflow: 'truncate',
        rich: flagStyles,
        formatter: (label: string, index: number) =>
          flagLabels[index] ? `{flag${index}| }  ${label}` : label,
      },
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
