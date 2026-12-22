import { inject, Service, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  PaymentAttention,
  Refund,
  RefundQuery,
  WebhookEvent,
  WebhookEventDetails,
  WebhookEventQuery,
} from './models';

@Service()
export class PaymentsService {
  private readonly api = inject(ApiService);
  private readonly counts = signal<PaymentAttention | null>(null);

  /** For the menu badges. */
  readonly attention = this.counts.asReadonly();

  refreshAttention(): void {
    this.api.get<PaymentAttention>('payments/attention').subscribe({
      next: (counts) => this.counts.set(counts),
      // An old count would be wrong, and a menu badge is not worth an error message.
      error: () => this.counts.set(null),
    });
  }

  refunds(query: RefundQuery): Observable<PagedResult<Refund>> {
    return this.api.get<PagedResult<Refund>>('payments/refunds', { params: query });
  }

  retryRefund(attemptId: string): Observable<Refund> {
    return this.api.post<Refund>(`payments/refunds/${attemptId}/retry`);
  }

  resolveRefund(attemptId: string, note: string): Observable<Refund> {
    return this.api.post<Refund>(`payments/refunds/${attemptId}/resolve`, { note });
  }

  webhookEvents(query: WebhookEventQuery): Observable<PagedResult<WebhookEvent>> {
    return this.api.get<PagedResult<WebhookEvent>>('payments/webhook-events', { params: query });
  }

  webhookEvent(id: string): Observable<WebhookEventDetails> {
    return this.api.get<WebhookEventDetails>(`payments/webhook-events/${id}`);
  }

  resolveWebhookEvent(id: string, note: string): Observable<void> {
    return this.api.post<void>(`payments/webhook-events/${id}/resolve`, { note });
  }
}
