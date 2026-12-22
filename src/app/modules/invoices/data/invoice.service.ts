import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  CreditNote,
  CreditNoteRequest,
  Invoice,
  InvoiceDetails,
  InvoiceQuery,
  InvoiceRequest,
  OnlinePayment,
  RecordPaymentRequest,
} from './models';

@Service()
export class InvoiceService {
  private readonly api = inject(ApiService);

  list(query: InvoiceQuery): Observable<PagedResult<Invoice>> {
    return this.api.get<PagedResult<Invoice>>('invoices', { params: query });
  }

  getById(id: string): Observable<InvoiceDetails> {
    return this.api.get<InvoiceDetails>(`invoices/${id}`);
  }

  create(payload: InvoiceRequest): Observable<InvoiceDetails> {
    return this.api.post<InvoiceDetails>('invoices', payload);
  }

  update(id: string, payload: InvoiceRequest): Observable<InvoiceDetails> {
    return this.api.put<InvoiceDetails>(`invoices/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`invoices/${id}`);
  }

  issue(id: string): Observable<Invoice> {
    return this.api.patch<Invoice>(`invoices/${id}/issue`);
  }

  createFromOrder(orderId: string): Observable<InvoiceDetails> {
    return this.api.post<InvoiceDetails>(`invoices/from-order/${orderId}`);
  }

  recordPayment(id: string, payload: RecordPaymentRequest): Observable<InvoiceDetails> {
    return this.api.post<InvoiceDetails>(`invoices/${id}/payments`, payload);
  }

  issueCreditNote(id: string, payload: CreditNoteRequest): Observable<CreditNote> {
    return this.api.post<CreditNote>(`invoices/${id}/credit-notes`, payload);
  }

  startOnlinePayment(id: string): Observable<OnlinePayment> {
    return this.api.post<OnlinePayment>(`invoices/${id}/online-payments`);
  }

  downloadPdf(id: string): Observable<Blob> {
    return this.api.download(`invoices/${id}/pdf`);
  }
}
