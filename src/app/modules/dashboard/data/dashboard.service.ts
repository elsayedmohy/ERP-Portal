import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { DashboardData } from './models';

@Service()
export class DashboardService {
  private readonly api = inject(ApiService);

  get(): Observable<DashboardData> {
    return this.api.get<DashboardData>('dashboard');
  }
}
