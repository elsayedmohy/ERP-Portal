import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import { Employee, EmployeeQuery, EmployeeRequest, UpdateEmployeeRequest } from './models';

@Service()
export class EmployeesService {
  private readonly api = inject(ApiService);

  list(query: EmployeeQuery | null): Observable<PagedResult<Employee>> {
    return this.api.get<PagedResult<Employee>>('employees', { params: query ?? undefined });
  }

  getById(id: string): Observable<Employee> {
    return this.api.get<Employee>(`employees/${id}`);
  }

  create(payload: EmployeeRequest): Observable<Employee> {
    return this.api.post<Employee>('employees', payload);
  }

  update(id: string, payload: UpdateEmployeeRequest): Observable<Employee> {
    return this.api.put<Employee>(`employees/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`employees/${id}`);
  }
}
