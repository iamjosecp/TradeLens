export interface TradeObservationFilter {
  reporterId?: string;
  reporterName?: string;
  partnerId?: string;
  productId?: string;
  datasetCode?: string;
  frequency?: string;
  flow?: string;
  indicator?: string;
  from?: string;
  to?: string;
  minValue?: number;
  maxValue?: number;
}
