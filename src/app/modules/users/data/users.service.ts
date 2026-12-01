import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  UpdateUserRequest,
  UserQuery,
  UserRequest,
  UserResponse,
  UserWarehousesRequest,
  UserWarehousesResponse,
} from './models';

@Service()
export class UsersService {
  private readonly api = inject(ApiService);

  list(query: UserQuery): Observable<PagedResult<UserResponse>> {
    return this.api.get<PagedResult<UserResponse>>(`users`, { params: query });
  }

  getById(id: string): Observable<UserResponse> {
    return this.api.get<UserResponse>(`users/${id}`);
  }

  create(payload: UserRequest): Observable<UserResponse> {
    return this.api.post<UserResponse>('users', payload);
  }

  update(id: string, payload: UpdateUserRequest): Observable<UserResponse> {
    return this.api.put<UserResponse>(`users/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`users/${id}`);
  }

  logoutAll(id: string): Observable<void> {
    return this.api.post<void>(`users/${id}/logout-all`);
  }

  getWarehouses(id: string): Observable<UserWarehousesResponse> {
    return this.api.get<UserWarehousesResponse>(`users/${id}/warehouses`);
  }

  setWarehouses(id: string, payload: UserWarehousesRequest): Observable<UserWarehousesResponse> {
    return this.api.put<UserWarehousesResponse>(`users/${id}/warehouses`, payload);
  }
}
