import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import { Showroom, ShowroomQuery, ShowroomRequest } from './models';

@Service()
export class ShowroomsService {
  private readonly api = inject(ApiService);

  list(query?: ShowroomQuery): Observable<PagedResult<Showroom>> {
    return this.api.get<PagedResult<Showroom>>('showrooms', { params: query });
  }

  getById(id: string): Observable<Showroom> {
    return this.api.get<Showroom>(`showrooms/${id}`);
  }

  create(payload: ShowroomRequest): Observable<Showroom> {
    return this.api.post<Showroom>('showrooms', payload);
  }

  update(id: string, payload: ShowroomRequest): Observable<Showroom> {
    return this.api.put<Showroom>(`showrooms/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`showrooms/${id}`);
  }
}
