import type { TradeAggregateResponse } from './trade-aggregate';

/** Bounded aggregate responses grouped by the dimensions used by trade visualizations. */
export interface TradeAggregateSet {
  readonly periods: TradeAggregateResponse;
  readonly partners: TradeAggregateResponse;
  readonly products: TradeAggregateResponse;
  readonly relationships: TradeAggregateResponse;
}
