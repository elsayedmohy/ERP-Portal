import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  CreatePurchaseOrderRequest,
  PurchaseOrder,
  PurchaseOrderDetails,
  PurchaseOrderQuery,
  UpdatePurchaseOrderRequest,
  UpdatePurchaseOrderStatusRequest,
} from './models';

@Service()
export class PurchaseOrdersService {
  private readonly api = inject(ApiService);

  list(query?: PurchaseOrderQuery): Observable<PagedResult<PurchaseOrder>> {
    return this.api.get<PagedResult<PurchaseOrder>>('purchaseorders', { params: query });
  }

  getById(id: string): Observable<PurchaseOrderDetails> {
    return this.api.get<PurchaseOrderDetails>(`purchaseorders/${id}`);
  }

  create(payload: CreatePurchaseOrderRequest): Observable<PurchaseOrderDetails> {
    return this.api.post<PurchaseOrderDetails>('purchaseorders', payload);
  }

  update(id: string, payload: UpdatePurchaseOrderRequest): Observable<PurchaseOrderDetails> {
    return this.api.put<PurchaseOrderDetails>(`purchaseorders/${id}`, payload);
  }

  updateStatus(
    id: string,
    payload: UpdatePurchaseOrderStatusRequest,
  ): Observable<PurchaseOrder> {
    return this.api.patch<PurchaseOrder>(`purchaseorders/${id}/status`, payload);
  }
}
