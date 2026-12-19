import type { TradeAggregateResponse } from '../../trade/models/trade-aggregate';

export interface DashboardAnalytics {
  readonly periods: TradeAggregateResponse;
  readonly partners: TradeAggregateResponse;
  readonly products: TradeAggregateResponse;
  readonly relationships: TradeAggregateResponse;
}

export type DashboardView = 'map' | 'globe' | 'analytics' | 'split';
