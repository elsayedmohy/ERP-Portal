import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { Governorate } from '@shared/data/labels';
import {
  Carrier,
  CreateCarrierRequest,
  SetCarrierRateRequest,
  UpdateCarrierRequest,
} from './models';

@Service()
export class CarriersService {
  private readonly api = inject(ApiService);

  list(includeInactive = false): Observable<Carrier[]> {
    return this.api.get<Carrier[]>('carriers', { params: { includeInactive } });
  }

  getById(id: string): Observable<Carrier> {
    return this.api.get<Carrier>(`carriers/${id}`);
  }

  create(payload: CreateCarrierRequest): Observable<Carrier> {
    return this.api.post<Carrier>('carriers', payload);
  }

  update(id: string, payload: UpdateCarrierRequest): Observable<Carrier> {
    return this.api.put<Carrier>(`carriers/${id}`, payload);
  }

  setRate(id: string, governorate: Governorate, payload: SetCarrierRateRequest): Observable<Carrier> {
    return this.api.put<Carrier>(`carriers/${id}/rates/${governorate}`, payload);
  }

  removeRate(id: string, governorate: Governorate): Observable<void> {
    return this.api.delete<void>(`carriers/${id}/rates/${governorate}`);
  }
}
