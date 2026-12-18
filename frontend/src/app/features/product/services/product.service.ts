import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { Product } from '../models/product';
import { API_BASE_URL } from '../../../core/config/api.confing';
@Service()
export class ProductService {
    private readonly http = inject(HttpClient);
    private readonly url = `${API_BASE_URL}/v1/products`;

    getAll(name?: string): Observable<Product[]> {
        let params = new HttpParams();
        
        if(name?.trim()) {
            params = params.set('name', name.trim());
        }

        return this.http.get<Product[]>(this.url, { params });
    }

    getById(id: string): Observable<Product> {
        return this.http.get<Product>(`${this.url}/${encodeURIComponent(id)}`);
    }   

}
