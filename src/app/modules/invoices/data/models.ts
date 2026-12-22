import type { InvoicePaymentStatus, InvoiceStatus, PaymentMethod } from '@shared/data/labels';
import { PageQuery } from '../../models';

export interface InvoiceQuery extends PageQuery {
  status?: InvoiceStatus | null;
  paymentStatus?: InvoicePaymentStatus | null;
  showroomId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface InvoiceRequest {
  showroomId: string;
  invoiceDate: string | null;
  /** Null on a new invoice: the API adds the default number of days. */
  dueDate: string | null;
  lines: InvoiceLineRequest[];
}

export interface InvoiceLineRequest {
  productId: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  /** Null uses the company's default rate. */
  taxRate: number | null;
}

export interface RecordPaymentRequest {
  amount: number;
  method: PaymentMethod;
  paymentDate: string;
  reference: string | null;
}

export interface CreditNoteRequest {
  reason: string;
  lines: { invoiceLineId: string; netAmount: number }[];
}

export interface OnlinePayment {
  attemptId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
}

export interface Invoice {
  id: string;
  orderId: string | null;
  showroomId: string;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  totalAmount: number;
  /** Null until the invoice is issued. */
  number: string | null;
  amountPaid: number;
  creditedAmount: number;
  /** Negative when more came in than the total; `refundDue` is then the difference. */
  balance: number;
  refundDue: number;
  /** Null unless the invoice is issued. */
  paymentStatus: InvoicePaymentStatus | null;
}

export interface InvoiceDetails extends Invoice {
  showroomName: string;
  subtotal: number;
  discountTotal: number;
  taxAmount: number;
  lines: InvoiceLine[];
  payments: InvoicePayment[];
  creditNotes: CreditNote[];
}

export interface InvoiceLine {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  lineGross: number;
  discount: number;
  taxRate: number;
  lineNet: number;
  lineTax: number;
  lineTotal: number;
}

export interface InvoicePayment {
  id: string;
  amount: number;
  paymentDate: string;
  method: PaymentMethod;
  reference: string | null;
  recordedById: string | null;
  recordedAt: string;
}

export interface CreditNote {
  id: string;
  number: string;
  invoiceId: string;
  creditDate: string;
  reason: string;
  netAmount: number;
  taxAmount: number;
  totalAmount: number;
}
