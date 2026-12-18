import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { Country } from '../models/country';
import { API_BASE_URL } from '../../../core/config/api.confing';
    
@Injectable({
    providedIn: 'root'
})
export class CountryService {

    private readonly http = inject(HttpClient);
    private readonly url = `${API_BASE_URL}/v1/countries`;

    getAll(name?: string): Observable<Country[]> {

        let params = new HttpParams();

        if(name?.trim()) {
            params = params.set('name', name.trim());
        }
        
        return this.http.get<Country[]>(this.url, { params });
    }

    getById(id: string): Observable<Country> {
        return this.http.get<Country>(`${this.url}/${encodeURIComponent(id)}`);
    }
}