export interface TradeObservation {
  id: number;
  reporterId: string;
  partnerId: string;
  productId: string;
  datasetCode: string;
  frequency: string;
  flow: string;
  indicator: string;
  period: string;
  value: number;
  flag: string | null;
}
