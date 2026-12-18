import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.confing';
import type { TradeObservation } from '../models/trade-observation';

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

  getById(id: number): Observable<TradeObservation> {
    return this.http.get<TradeObservation>(`${this.url}/${encodeURIComponent(id)}`);
  }
}
