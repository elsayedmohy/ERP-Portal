import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { Governorate } from '@shared/data/labels';
import { AwaitingShipment, BookShipmentRequest, Shipment, ShippingQuote } from './models';

@Service()
export class ShippingService {
  private readonly api = inject(ApiService);

  quote(governorate: Governorate): Observable<ShippingQuote> {
    return this.api.get<ShippingQuote>('shipping-quotes', { params: { governorate } });
  }

  awaitingShipments(): Observable<AwaitingShipment[]> {
    return this.api.get<AwaitingShipment[]>('shipments/awaiting');
  }

  getShipment(orderId: string): Observable<Shipment> {
    return this.api.get<Shipment>(`orders/${orderId}/shipment`);
  }

  bookShipment(orderId: string, payload: BookShipmentRequest): Observable<Shipment> {
    return this.api.post<Shipment>(`orders/${orderId}/shipment`, payload);
  }
}
