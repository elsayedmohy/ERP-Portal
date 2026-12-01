import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PageQuery, PagedResult } from '../../models';
import { Warehouse, WarehouseRequest } from './models';

@Service()
export class WarehousesService {
  private readonly api = inject(ApiService);

  list(query?: PageQuery): Observable<PagedResult<Warehouse>> {
    return this.api.get<PagedResult<Warehouse>>('warehouses', { params: query });
  }

  getById(id: string): Observable<Warehouse> {
    return this.api.get<Warehouse>(`warehouses/${id}`);
  }

  create(payload: WarehouseRequest): Observable<Warehouse> {
    return this.api.post<Warehouse>('warehouses', payload);
  }

  update(id: string, payload: WarehouseRequest): Observable<Warehouse> {
    return this.api.put<Warehouse>(`warehouses/${id}`, payload);
  }
}
