import type { TradeAggregate } from '../../trade/models/trade-aggregate';

export interface AggregateSeries {
  readonly key: string;
  readonly datasetCode: string;
  readonly frequency: string;
  readonly flow: string;
  readonly indicator: string;
  readonly label: string;
}

export function aggregateSeriesFor(rows: readonly TradeAggregate[]): AggregateSeries[] {
  const series = new Map<string, AggregateSeries>();
  for (const row of rows) {
    const dimensions = [row.datasetCode, row.frequency, row.flow, row.indicator] as const;
    const key = JSON.stringify(dimensions);
    if (!series.has(key)) {
      series.set(key, {
        key,
        datasetCode: row.datasetCode,
        frequency: row.frequency,
        flow: row.flow,
        indicator: row.indicator,
        label: dimensions.join(' · '),
      });
    }
  }
  return [...series.values()];
}

export function rowsForAggregateSeries(
  rows: readonly TradeAggregate[],
  seriesKey: string,
): TradeAggregate[] {
  return rows.filter(
    (row) =>
      JSON.stringify([row.datasetCode, row.frequency, row.flow, row.indicator]) === seriesKey,
  );
}
