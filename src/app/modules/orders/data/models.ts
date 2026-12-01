import { PageQuery, PaymentMethod } from '../../models';
import type { OrderStatus } from '@shared/data/labels';

export interface OrderQuery extends PageQuery {
  status?: OrderStatus | null;
  showroomId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface Order {
  id: string;
  showroomId: string;
  showroomName: string;
  orderDate: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  totalAmount: number;
}

export interface OrderDetails {
  id: string;
  showroomId: string;
  invoiceId: string | null;
  showroomName: string;
  orderDate: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  totalAmount: number;
  lines: OrderLine[];
}

export interface CreateOrderRequest {
  showroomId: string;
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  lines: OrderLineRequest[];
  orderDate?: string | null;
}

export interface UpdateOrderRequest {
  paymentMethod: PaymentMethod;
  shippingAddress: string;
}

export interface UpdateOrderStatusRequest {
  status: string;
}

export interface OrderLineRequest {
  productId: string;
  quantity: number;
  discount: number;
}

export interface OrderLine {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export type { OrderStatus } from '@shared/data/labels';
