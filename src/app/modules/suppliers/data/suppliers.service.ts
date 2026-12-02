import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PageQuery, PagedResult } from '../../models';
import { Supplier, SupplierRequest } from './models';

@Service()
export class SuppliersService {
  private readonly api = inject(ApiService);

  list(query?: PageQuery): Observable<PagedResult<Supplier>> {
    return this.api.get<PagedResult<Supplier>>('suppliers', { params: query });
  }

  getById(id: string): Observable<Supplier> {
    return this.api.get<Supplier>(`suppliers/${id}`);
  }

  create(payload: SupplierRequest): Observable<Supplier> {
    return this.api.post<Supplier>('suppliers', payload);
  }

  update(id: string, payload: SupplierRequest): Observable<Supplier> {
    return this.api.put<Supplier>(`suppliers/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`suppliers/${id}`);
  }
}
