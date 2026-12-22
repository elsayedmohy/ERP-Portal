import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { Governorate } from '@shared/data/labels';
import { PagedResult, PageQuery } from '../../models';
import { AwaitingShipment, BookShipmentRequest, Shipment, ShippingQuote } from './models';

@Service()
export class ShippingService {
  private readonly api = inject(ApiService);

  quote(governorate: Governorate): Observable<ShippingQuote> {
    return this.api.get<ShippingQuote>('shipping-quotes', { params: { governorate } });
  }

  awaitingShipments(query: PageQuery): Observable<PagedResult<AwaitingShipment>> {
    return this.api.get<PagedResult<AwaitingShipment>>('shipments/awaiting', { params: query });
  }

  getShipment(orderId: string): Observable<Shipment> {
    return this.api.get<Shipment>(`orders/${orderId}/shipment`);
  }

  bookShipment(orderId: string, payload: BookShipmentRequest): Observable<Shipment> {
    return this.api.post<Shipment>(`orders/${orderId}/shipment`, payload);
  }
}
