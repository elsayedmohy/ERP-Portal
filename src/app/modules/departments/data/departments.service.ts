import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult, PageQuery } from '../../models';
import { Department, DepartmentRequest } from './models';

@Service()
export class DepartmentsService {
  private readonly api = inject(ApiService);

  list(query?: PageQuery): Observable<PagedResult<Department>> {
    return this.api.get<PagedResult<Department>>('departments', { params: query });
  }

  getById(id: string): Observable<Department> {
    return this.api.get<Department>(`departments/${id}`);
  }

  create(payload: DepartmentRequest): Observable<Department> {
    return this.api.post<Department>('departments', payload);
  }

  update(id: string, payload: DepartmentRequest): Observable<Department> {
    return this.api.put<Department>(`departments/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`departments/${id}`);
  }
}
