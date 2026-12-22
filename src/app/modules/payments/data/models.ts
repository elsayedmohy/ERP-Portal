import { PaymentAttemptStatus, WebhookEventStatus } from '@shared/data/labels';
import { PageQuery } from '../../models';

/** How many things wait for a person. */
export interface PaymentAttention {
  refundsFailed: number;
  webhookEventsToReview: number;
}

export interface RefundQuery extends PageQuery {
  status: PaymentAttemptStatus;
}

export interface Refund {
  attemptId: string;
  /** A payment is for an invoice or for an order checkout, never both. */
  invoiceId: string | null;
  invoiceNumber: string | null;
  orderId: string | null;
  amount: number;
  currency: string;
  status: PaymentAttemptStatus;
  providerTransactionId: string | null;
  refundAttempts: number;
  refundError: string | null;
  paidAt: string | null;
  refundedAt: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface WebhookEventQuery extends PageQuery {
  status?: WebhookEventStatus | null;
  signatureValid?: boolean | null;
  from?: string | null;
  to?: string | null;
}

export interface WebhookEvent {
  id: string;
  provider: string;
  receivedAt: string;
  signatureValid: boolean;
  rejectionReason: string | null;
  status: WebhookEventStatus;
  result: string | null;
  providerEventId: string | null;
  attemptId: string | null;
  invoiceId: string | null;
  invoiceNumber: string | null;
  success: boolean | null;
  amount: number | null;
  currency: string | null;
  processingAttempts: number;
  nextAttemptAt: string | null;
  processedAt: string | null;
  resolvedByName: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
}

export interface WebhookEventDetails {
  event: WebhookEvent;
  /** The API hides names, contact details and tokens. */
  payload: string;
}
