import { PageQuery } from '../../models';
import { PurchaseOrderStatus } from '@shared/data/labels';

export interface PurchaseOrderQuery extends PageQuery {
  status?: PurchaseOrderStatus | null;
  supplierId?: string | null;
  from?: string | null;
  to?: string | null;
}

export interface PurchaseLine {
  id: string;
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseLineRequest {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  supplierId: string;
  warehouseId: string;
  orderDate: string;
  expectedDelivery: string;
  status: PurchaseOrderStatus;
  totalAmount: number;
}

export interface PurchaseOrderDetails extends PurchaseOrder {
  lines: PurchaseLine[];
}

export interface CreatePurchaseOrderRequest {
  supplierId: string;
  warehouseId: string;
  lines: PurchaseLineRequest[];
  orderDate?: string | null;
  expectedDelivery: string;
}

export interface UpdatePurchaseOrderRequest {
  expectedDelivery: string;
  lines: PurchaseLineRequest[];
}

export interface UpdatePurchaseOrderStatusRequest {
  status: PurchaseOrderStatus;
}
