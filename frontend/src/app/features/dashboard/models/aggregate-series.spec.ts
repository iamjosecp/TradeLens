import { describe, expect, it } from 'vitest';

import type { TradeAggregate } from '../../trade/models/trade-aggregate';
import { aggregateSeriesFor, rowsForAggregateSeries } from './aggregate-series';

const rows: TradeAggregate[] = [
  {
    groupBy: 'PERIOD',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: 'PE',
    partnerId: null,
    productId: null,
    period: '2025-01-01',
    value: 100,
    observationCount: 2,
  },
  {
    groupBy: 'PERIOD',
    datasetCode: 'DS-A',
    frequency: 'M',
    flow: 'EXPORT',
    indicator: 'VALUE_EUR',
    reporterId: 'PE',
    partnerId: null,
    productId: null,
    period: '2025-02-01',
    value: 120,
    observationCount: 3,
  },
  {
    groupBy: 'PERIOD',
    datasetCode: 'DS-A',
    frequency: 'A',
    flow: 'EXPORT',
    indicator: 'NET_MASS_KG',
    reporterId: 'PE',
    partnerId: null,
    productId: null,
    period: '2025-01-01',
    value: 900,
    observationCount: 1,
  },
];

describe('aggregate series helpers', () => {
  it('creates one series per exact dataset, frequency, flow, and indicator tuple', () => {
    const series = aggregateSeriesFor(rows);

    expect(series).toHaveLength(2);
    expect(series[0]?.label).toBe('DS-A · M · EXPORT · VALUE_EUR');
    expect(series[1]?.label).toBe('DS-A · A · EXPORT · NET_MASS_KG');
  });

  it('keeps only records that match every series dimension', () => {
    const monthlySeries = aggregateSeriesFor(rows)[0];

    expect(monthlySeries).toBeDefined();
    expect(rowsForAggregateSeries(rows, monthlySeries!.key).map((row) => row.period)).toEqual([
      '2025-01-01',
      '2025-02-01',
    ]);
  });
});
