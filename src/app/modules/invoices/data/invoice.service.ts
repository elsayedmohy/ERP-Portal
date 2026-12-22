import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import { Invoice, InvoiceDetails, InvoiceQuery } from './models';

@Service()
export class InvoiceService {
  private readonly api = inject(ApiService);

  list(query: InvoiceQuery): Observable<PagedResult<Invoice>> {
    return this.api.get<PagedResult<Invoice>>('invoices', { params: query });
  }

  getById(id: string): Observable<InvoiceDetails> {
    return this.api.get<InvoiceDetails>(`invoices/${id}`);
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.api.download(`invoices/${id}/pdf`);
  }
}
