/**
 * Enum values and human labels copied from the backend enums.
 * Keep the values exactly as the API serialises them; only the labels change.
 */

export const ORDER_STATUSES = [
  'Draft',
  'PendingApproval',
  'Confirmed',
  'Preparing',
  'Shipped',
  'Delivered',
  'Cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  Draft: 'Draft',
  PendingApproval: 'Pending approval',
  Confirmed: 'Confirmed',
  Preparing: 'Preparing',
  Shipped: 'Shipped',
  Delivered: 'Delivered',
  Cancelled: 'Cancelled',
};

export const INVOICE_STATUSES = ['Issued', 'Draft', 'Cancelled'] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];
export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  Issued: 'Issued',
  Draft: 'Draft',
  Cancelled: 'Cancelled',
};

/** Computed by the backend; stored on invoices. */
export const INVOICE_PAYMENT_STATUSES = ['Due', 'PartiallyPaid', 'Paid', 'Overdue'] as const;
export type InvoicePaymentStatus = (typeof INVOICE_PAYMENT_STATUSES)[number];
export const INVOICE_PAYMENT_STATUS_LABELS: Record<InvoicePaymentStatus, string> = {
  Due: 'Due',
  PartiallyPaid: 'Partially paid',
  Paid: 'Paid',
  Overdue: 'Overdue',
};

export const PURCHASE_ORDER_STATUSES = ['Pending', 'Received', 'Cancelled'] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];
export const PURCHASE_ORDER_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  Pending: 'Pending',
  Received: 'Received',
  Cancelled: 'Cancelled',
};

export const PAYMENT_METHODS = ['Cash', 'CreditCard', 'Online'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  Cash: 'Cash',
  CreditCard: 'Credit card',
  Online: 'Online payment',
};

export const PAYMENT_TERMS = ['DueOnReceipt', 'CashOnDelivery', 'Prepaid'] as const;
export type PaymentTerms = (typeof PAYMENT_TERMS)[number];
export const PAYMENT_TERMS_LABELS: Record<PaymentTerms, string> = {
  DueOnReceipt: 'Due on receipt',
  CashOnDelivery: 'Cash on delivery',
  Prepaid: 'Prepaid',
};

export const STOCK_MOVEMENT_TYPES = [
  'OpeningBalance',
  'PurchaseReceipt',
  'SalesIssue',
  'SalesReversal',
  'Adjustment',
  'TransferOut',
  'TransferIn',
  'TransferReturn',
] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];
export const STOCK_MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  OpeningBalance: 'Opening balance',
  PurchaseReceipt: 'Purchase receipt',
  SalesIssue: 'Sales issue',
  SalesReversal: 'Sales reversal',
  Adjustment: 'Adjustment',
  TransferOut: 'Transfer out',
  TransferIn: 'Transfer in',
  TransferReturn: 'Transfer return',
};

export const STOCK_TRANSFER_STATUSES = ['InTransit', 'Received', 'Cancelled'] as const;
export type StockTransferStatus = (typeof STOCK_TRANSFER_STATUSES)[number];
export const STOCK_TRANSFER_STATUS_LABELS: Record<StockTransferStatus, string> = {
  InTransit: 'In transit',
  Received: 'Received',
  Cancelled: 'Cancelled',
};

export const SHIPMENT_STATUSES = ['Booked', 'Cancelled'] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];
export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  Booked: 'Booked',
  Cancelled: 'Cancelled',
};

export const EXPORT_STATUSES = ['Pending', 'Running', 'Completed', 'Failed'] as const;
export type ExportStatus = (typeof EXPORT_STATUSES)[number];
export const EXPORT_STATUS_LABELS: Record<ExportStatus, string> = {
  Pending: 'Pending',
  Running: 'Running',
  Completed: 'Completed',
  Failed: 'Failed',
};

export const CHECKOUT_STATUSES = ['AwaitingPayment', 'Completed', 'Expired', 'Failed'] as const;
export type CheckoutStatus = (typeof CHECKOUT_STATUSES)[number];
export const CHECKOUT_STATUS_LABELS: Record<CheckoutStatus, string> = {
  AwaitingPayment: 'Awaiting payment',
  Completed: 'Completed',
  Expired: 'Expired',
  Failed: 'Failed',
};

export const PAYMENT_ATTEMPT_STATUSES = [
  'Pending',
  'Succeeded',
  'Failed',
  'NeedsRefund',
  'Voided',
  'Refunded',
  'RefundFailed',
  'RefundedManually',
] as const;
export type PaymentAttemptStatus = (typeof PAYMENT_ATTEMPT_STATUSES)[number];
export const PAYMENT_ATTEMPT_STATUS_LABELS: Record<PaymentAttemptStatus, string> = {
  Pending: 'Pending',
  Succeeded: 'Succeeded',
  Failed: 'Failed',
  NeedsRefund: 'Needs refund',
  Voided: 'Voided',
  Refunded: 'Refunded',
  RefundFailed: 'Refund failed',
  RefundedManually: 'Refunded manually',
};

export const WEBHOOK_EVENT_STATUSES = [
  'Received',
  'Rejected',
  'Processed',
  'Ignored',
  'Failed',
  'NeedsReview',
  'Resolved',
] as const;
export type WebhookEventStatus = (typeof WEBHOOK_EVENT_STATUSES)[number];
export const WEBHOOK_EVENT_STATUS_LABELS: Record<WebhookEventStatus, string> = {
  Received: 'Received',
  Rejected: 'Rejected',
  Processed: 'Processed',
  Ignored: 'Ignored',
  Failed: 'Failed',
  NeedsReview: 'Needs review',
  Resolved: 'Resolved',
};

export const GOVERNORATES = [
  'Cairo',
  'Giza',
  'Alexandria',
  'Qalyubia',
  'Sharqia',
  'Dakahlia',
  'Gharbia',
  'Monufia',
  'Beheira',
  'KafrElSheikh',
  'Damietta',
  'PortSaid',
  'Ismailia',
  'Suez',
  'NorthSinai',
  'SouthSinai',
  'Faiyum',
  'BeniSuef',
  'Minya',
  'Asyut',
  'Sohag',
  'Qena',
  'Luxor',
  'Aswan',
  'RedSea',
  'NewValley',
  'Matrouh',
] as const;
export type Governorate = (typeof GOVERNORATES)[number];
export const GOVERNORATE_LABELS: Record<Governorate, string> = {
  Cairo: 'Cairo',
  Giza: 'Giza',
  Alexandria: 'Alexandria',
  Qalyubia: 'Qalyubia',
  Sharqia: 'Sharqia',
  Dakahlia: 'Dakahlia',
  Gharbia: 'Gharbia',
  Monufia: 'Monufia',
  Beheira: 'Beheira',
  KafrElSheikh: 'Kafr El Sheikh',
  Damietta: 'Damietta',
  PortSaid: 'Port Said',
  Ismailia: 'Ismailia',
  Suez: 'Suez',
  NorthSinai: 'North Sinai',
  SouthSinai: 'South Sinai',
  Faiyum: 'Faiyum',
  BeniSuef: 'Beni Suef',
  Minya: 'Minya',
  Asyut: 'Asyut',
  Sohag: 'Sohag',
  Qena: 'Qena',
  Luxor: 'Luxor',
  Aswan: 'Aswan',
  RedSea: 'Red Sea',
  NewValley: 'New Valley',
  Matrouh: 'Matrouh',
};

/** Returns the human label for an API enum value, falling back to the raw value. */
export function labelOf<T extends string>(
  labels: Record<T, string>,
  value: T | string | null | undefined,
): string {
  if (!value) {
    return '—';
  }

  return (labels as Record<string, string>)[value] ?? value;
}
