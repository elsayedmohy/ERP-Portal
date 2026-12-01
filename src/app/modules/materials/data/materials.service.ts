import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';

export interface Material {
  id: string;
  name: string;
}

export interface MaterialRequest {
  name: string;
}

@Service()
export class MaterialsService {
  private readonly api = inject(ApiService);

  list(): Observable<Material[]> {
    return this.api.get<Material[]>('materials');
  }

  create(payload: MaterialRequest): Observable<Material> {
    return this.api.post<Material>('materials', payload);
  }

  update(id: string, payload: MaterialRequest): Observable<Material> {
    return this.api.put<Material>(`materials/${id}`, payload);
  }
}
