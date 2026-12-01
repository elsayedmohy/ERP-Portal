import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  AdjustStockRequest,
  AdjustStockResponse,
  CancelTransferRequest,
  LowStockItem,
  LowStockQuery,
  StockMovement,
  StockMovementQuery,
  StockReconciliation,
  StockTransfer,
  StockTransferQuery,
  TransferStockRequest,
  WarehouseStock,
  WarehouseStockQuery,
} from './models';

@Service()
export class StockService {
  private readonly api = inject(ApiService);

  warehouseStock(warehouseId: string, query: WarehouseStockQuery | null): Observable<PagedResult<WarehouseStock>> {
    return this.api.get<PagedResult<WarehouseStock>>(`warehouses/${warehouseId}/stock`, {
      params: query ?? undefined,
    });
  }

  adjust(warehouseId: string, payload: AdjustStockRequest): Observable<AdjustStockResponse> {
    return this.api.post<AdjustStockResponse>(`warehouses/${warehouseId}/stock/adjust`, payload);
  }

  movements(warehouseId: string, query: StockMovementQuery | null): Observable<PagedResult<StockMovement>> {
    return this.api.get<PagedResult<StockMovement>>(`warehouses/${warehouseId}/movements`, {
      params: query ?? undefined,
    });
  }

  lowStock(query: LowStockQuery | null): Observable<PagedResult<LowStockItem>> {
    return this.api.get<PagedResult<LowStockItem>>('stock/low', { params: query ?? undefined });
  }

  reconciliation(): Observable<StockReconciliation> {
    return this.api.get<StockReconciliation>('stock/reconciliation');
  }

  listTransfers(query: StockTransferQuery | null): Observable<PagedResult<StockTransfer>> {
    return this.api.get<PagedResult<StockTransfer>>('stock/transfers', { params: query ?? undefined });
  }

  getTransfer(id: string): Observable<StockTransfer> {
    return this.api.get<StockTransfer>(`stock/transfers/${id}`);
  }

  createTransfer(payload: TransferStockRequest): Observable<StockTransfer> {
    return this.api.post<StockTransfer>('stock/transfers', payload);
  }

  receiveTransfer(id: string): Observable<StockTransfer> {
    return this.api.post<StockTransfer>(`stock/transfers/${id}/receive`, {});
  }

  cancelTransfer(id: string, payload: CancelTransferRequest): Observable<StockTransfer> {
    return this.api.post<StockTransfer>(`stock/transfers/${id}/cancel`, payload);
  }
}
