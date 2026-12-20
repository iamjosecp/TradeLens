export type TradeAggregationDimension =
  | 'REPORTER'
  | 'PARTNER'
  | 'PRODUCT'
  | 'PERIOD'
  | 'RELATIONSHIP';

export interface TradeAggregate {
  groupBy: TradeAggregationDimension;
  datasetCode: string;
  frequency: string;
  flow: string;
  indicator: string;
  reporterId: string | null;
  partnerId: string | null;
  productId: string | null;
  period: string | null;
  value: number;
  observationCount: number;
}

export interface TradeAggregateResponse {
  content: TradeAggregate[];
  truncated: boolean;
  limit: number;
}
