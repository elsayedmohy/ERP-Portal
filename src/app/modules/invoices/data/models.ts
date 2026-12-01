import { PageQuery, PaymentMethod } from '../../models';
import type { InvoiceStatus } from '@shared/data/labels';

export interface InvoiceQuery extends PageQuery {
  status?: InvoiceStatus | null;
  showroomId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface CreateInvoiceRequest {
  showroomId: string;
  invoiceDate?: string | null;
  dueDate?: string | null;
  lines: InvoiceLineRequest[];
}

export interface UpdateInvoiceRequest {
  showroomId: string;
  invoiceDate: string;
  dueDate: string;
  lines: InvoiceLineRequest[];
}

export interface InvoiceLineRequest {
  productId?: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate?: number | null;
}

export interface InvoiceLineResponse {
  id: string;
  productId: string | null;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
  lineNet: number;
  lineTax: number;
  lineTotal: number;
}

export interface InvoiceDetailsResponse {
  id: string;
  orderId: string | null;
  showroomId: string;
  showroomName: string;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  paidAt: string | null;
  paymentMethod: PaymentMethod | null;
  lines: InvoiceLineResponse[];
}

export interface Invoice {
  id: string;
  orderId: string | null;
  showroomId: string;
  invoiceDate: string;
  dueDate: string;
  status: InvoiceStatus;
  totalAmount: number;
  paidAt: string | null;
}

export interface PayInvoiceRequest {
  paymentMethod: PaymentMethod;
  paymentDate?: string | null;
}

export type { InvoiceStatus } from '@shared/data/labels';
