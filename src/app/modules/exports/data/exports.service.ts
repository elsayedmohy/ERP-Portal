import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { ExportJob } from './models';

@Service()
export class ExportsService {
  private readonly api = inject(ApiService);

  startInvoices(year: number): Observable<ExportJob> {
    return this.api.post<ExportJob>('exports/invoices', { year });
  }

  getById(id: string): Observable<ExportJob> {
    return this.api.get<ExportJob>(`exports/${id}`);
  }

  download(id: string): Observable<Blob> {
    return this.api.download(`exports/${id}/file`);
  }
}
