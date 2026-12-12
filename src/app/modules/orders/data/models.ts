import { PageQuery, PaymentMethod } from '../../models';
import type { CheckoutStatus, Governorate, OrderStatus } from '@shared/data/labels';

export interface OrderQuery extends PageQuery {
  status?: OrderStatus | null;
  showroomId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface Order {
  id: string;
  version: number;
  showroomId: string;
  warehouseId: string;
  showroomName: string;
  orderDate: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  shippingGovernorate: Governorate | null;
  totalAmount: number;
}

export interface OrderDetails extends Order {
  invoiceId: string | null;
  notes: string | null;
  lines: OrderLine[];
}

export interface OrderLine {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  discount: number;
}

export interface OrderLineRequest {
  productId: string;
  quantity: number;
  discount: number;
}

export interface CreateOrderRequest {
  showroomId: string;
  warehouseId: string;
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  shippingGovernorate: Governorate;
  lines: OrderLineRequest[];
  notes?: string | null;
}

export interface UpdateOrderRequest {
  paymentMethod: PaymentMethod;
  shippingAddress: string;
  shippingGovernorate: Governorate;
  notes?: string | null;
}

export interface UpdateOrderStatusRequest {
  status: OrderStatus;
}

export interface OrderStatusChange {
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  changedById: string | null;
  changedByName: string | null;
  changedAt: string;
  reason: string | null;
}

export interface StockShortage {
  productId: string;
  productName: string;
  requested: number;
  available: number;
}

export interface CheckoutVehicle {
  carrierId: string;
  carrierName: string;
  price: number;
}

export interface Checkout {
  id: string;
  orderId: string;
  status: CheckoutStatus;
  goodsAmount: number;
  shippingAmount: number;
  totalAmount: number;
  checkoutUrl: string | null;
  expiresAt: string;
  customerMessage: string | null;
  vehicles: CheckoutVehicle[];
}

export interface CheckoutVehicleRequest {
  carrierId: string;
}

export interface StartCheckoutRequest {
  vehicles: CheckoutVehicleRequest[];
}

export type StartCheckoutOutcome = 'AwaitingPayment' | 'AwaitingApproval';

export interface StartCheckoutResponse {
  outcome: StartCheckoutOutcome;
  orderVersion: number;
  checkout: Checkout | null;
}

export type { CheckoutStatus, OrderStatus } from '@shared/data/labels';
