import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService, ifMatch } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  Checkout,
  CreateOrderRequest,
  Order,
  OrderDetails,
  OrderQuery,
  OrderStatusChange,
  StartCheckoutRequest,
  StartCheckoutResponse,
  UpdateOrderRequest,
  UpdateOrderStatusRequest,
} from './models';

@Service()
export class OrdersService {
  private readonly api = inject(ApiService);

  list(query: OrderQuery): Observable<PagedResult<Order>> {
    return this.api.get<PagedResult<Order>>('orders', { params: query });
  }

  getById(id: string): Observable<OrderDetails> {
    return this.api.get<OrderDetails>(`orders/${id}`);
  }

  getHistory(id: string): Observable<OrderStatusChange[]> {
    return this.api.get<OrderStatusChange[]>(`orders/${id}/history`);
  }

  create(payload: CreateOrderRequest): Observable<OrderDetails> {
    return this.api.post<OrderDetails>('orders', payload);
  }

  update(id: string, version: number, payload: UpdateOrderRequest): Observable<Order> {
    return this.api.put<Order>(`orders/${id}`, payload, { headers: ifMatch(version) });
  }

  updateStatus(id: string, version: number, payload: UpdateOrderStatusRequest): Observable<Order> {
    return this.api.patch<Order>(`orders/${id}/status`, payload, { headers: ifMatch(version) });
  }

  submit(id: string, version: number): Observable<Order> {
    return this.api.post<Order>(`orders/${id}/submit`, undefined, { headers: ifMatch(version) });
  }

  approve(id: string, version: number): Observable<Order> {
    return this.api.post<Order>(`orders/${id}/approve`, undefined, { headers: ifMatch(version) });
  }

  reject(id: string, version: number, reason: string): Observable<Order> {
    return this.api.post<Order>(`orders/${id}/reject`, { reason }, { headers: ifMatch(version) });
  }

  cancel(id: string, version: number, reason: string): Observable<Order> {
    return this.api.post<Order>(`orders/${id}/cancel`, { reason }, { headers: ifMatch(version) });
  }

  startCheckout(
    id: string,
    version: number,
    payload: StartCheckoutRequest,
  ): Observable<StartCheckoutResponse> {
    return this.api.post<StartCheckoutResponse>(`orders/${id}/checkout`, payload, {
      headers: ifMatch(version),
    });
  }

  getCheckout(id: string): Observable<Checkout> {
    return this.api.get<Checkout>(`orders/${id}/checkout`);
  }
}
