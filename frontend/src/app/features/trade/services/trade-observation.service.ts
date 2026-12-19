import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.confing';
import type { PageResponse } from '../../../shared/models/page-response';
import type { TradeAggregateResponse, TradeAggregationDimension } from '../models/trade-aggregate';
import type { TradeObservation } from '../models/trade-observation';
import type { TradeObservationFilter } from '../models/trade-observation-filter';

@Service()
export class TradeObservationService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/v1/traders`;

  getAll(name?: string): Observable<TradeObservation[]> {
    let params = new HttpParams();
    const trimmedName = name?.trim();
    if (trimmedName) {
      params = params.set('name', trimmedName);
    }

    return this.http.get<TradeObservation[]>(this.url, { params });
  }

  search(
    filters: TradeObservationFilter = {},
    page = 0,
    size = 50,
    sort = 'period,desc',
  ): Observable<PageResponse<TradeObservation>> {
    const params = this.filterParams(filters)
      .set('page', page)
      .set('size', size)
      .set('sort', sort);

    return this.http.get<PageResponse<TradeObservation>>(this.url + '/search', { params });
  }

  getAggregates(
    filters: TradeObservationFilter,
    groupBy: TradeAggregationDimension,
    limit = 100,
  ): Observable<TradeAggregateResponse> {
    const params = this.filterParams(filters)
      .set('groupBy', groupBy)
      .set('limit', limit);

    return this.http.get<TradeAggregateResponse>(this.url + '/aggregates', { params });
  }

  getById(id: number): Observable<TradeObservation> {
    return this.http.get<TradeObservation>(`${this.url}/${encodeURIComponent(id)}`);
  }

  private filterParams(filters: TradeObservationFilter): HttpParams {
    const filterKeys: readonly (keyof TradeObservationFilter)[] = [
      'reporterId',
      'reporterName',
      'partnerId',
      'productId',
      'datasetCode',
      'frequency',
      'flow',
      'indicator',
      'from',
      'to',
      'minValue',
      'maxValue',
    ];
    let params = new HttpParams();

    for (const key of filterKeys) {
      const value = filters[key];
      if (typeof value === 'string' && value.trim()) {
        params = params.set(key, value.trim());
      } else if (typeof value === 'number' && Number.isFinite(value)) {
        params = params.set(key, value);
      }
    }

    return params;
  }
}
