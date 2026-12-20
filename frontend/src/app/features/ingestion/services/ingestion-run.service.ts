import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import type { Observable } from 'rxjs';

import { API_BASE_URL } from '../../../core/config/api.confing';
import type { PageResponse } from '../../../shared/models/page-response';
import type { IngestionRun } from '../models/ingestion-run';

@Service()
export class IngestionRunService {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE_URL}/v1/ingestions`;

  getAll(page?: number, size?: number): Observable<PageResponse<IngestionRun>> {
    let params = new HttpParams();
    if (page !== undefined) {
      params = params.set('page', page);
    }
    if (size !== undefined) {
      params = params.set('size', size);
    }

    return this.http.get<PageResponse<IngestionRun>>(this.url, { params });
  }

  getById(id: number): Observable<IngestionRun> {
    return this.http.get<IngestionRun>(`${this.url}/${encodeURIComponent(id)}`);
  }
}
