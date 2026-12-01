import { PageQuery } from '../../models';

export type StockMovementType =
  | 'OpeningBalance'
  | 'PurchaseReceipt'
  | 'SalesIssue'
  | 'SalesReversal'
  | 'Adjustment'
  | 'TransferOut'
  | 'TransferIn'
  | 'TransferReturn';

export type StockTransferStatus = 'InTransit' | 'Received' | 'Cancelled';

export interface WarehouseStock {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  reserved: number;
  available: number;
  reorderLevel: number;
}

export interface WarehouseStockQuery extends PageQuery {
  lowStock?: boolean | null;
}

export interface AdjustStockRequest {
  productId: string;
  delta: number;
  reason: string;
}

export interface AdjustStockResponse {
  warehouseId: string;
  productId: string;
  quantity: number;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: StockMovementType;
  quantity: number;
  balanceAfter: number;
  referenceId: string | null;
  reason: string | null;
  createdById: string;
  createdByName: string | null;
  createdAt: string;
}

export interface StockMovementQuery extends PageQuery {
  productId?: string | null;
  type?: StockMovementType | null;
  referenceId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface LowStockItem {
  warehouseId: string;
  warehouseCode: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  reserved: number;
  available: number;
  reorderLevel: number;
  shortage: number;
}

export interface LowStockQuery extends PageQuery {
  warehouseId?: string | null;
}

export interface TransferLine {
  productId: string;
  quantity: number;
}

export interface StockTransfer {
  id: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  status: StockTransferStatus;
  reason: string;
  dispatchedById: string;
  dispatchedAt: string;
  receivedById: string | null;
  receivedAt: string | null;
  cancelledById: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  lines: TransferLine[];
}

export interface StockTransferQuery extends PageQuery {
  status?: StockTransferStatus | null;
  warehouseId?: string | null;
}

export interface TransferStockRequest {
  fromWarehouseId: string;
  toWarehouseId: string;
  reason: string;
  lines: TransferLine[];
}

export interface CancelTransferRequest {
  reason: string;
}

export interface StockMismatch {
  warehouseId: string;
  warehouseCode: string;
  productId: string;
  sku: string;
  balance: number;
  ledgerTotal: number;
  difference: number;
}

export interface ReservationMismatch {
  warehouseId: string;
  warehouseCode: string;
  productId: string;
  sku: string;
  reserved: number;
  openOrdersTotal: number;
  difference: number;
}

export interface StockReconciliation {
  checkedAt: string;
  mismatches: StockMismatch[];
  reservationMismatches: ReservationMismatch[];
}
