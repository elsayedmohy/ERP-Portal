import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PageQuery, PagedResult } from '../../models';
import { Warehouse } from './models';

@Service()
export class WarehousesService {
  private readonly api = inject(ApiService);

  list(query?: PageQuery): Observable<PagedResult<Warehouse>> {
    return this.api.get<PagedResult<Warehouse>>('warehouses', { params: query });
  }
}
