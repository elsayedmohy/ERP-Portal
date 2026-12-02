import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { Governorate } from '@shared/data/labels';
import { AwaitingShipment, ShippingQuote } from './models';

@Service()
export class ShippingService {
  private readonly api = inject(ApiService);

  quote(governorate: Governorate): Observable<ShippingQuote> {
    return this.api.get<ShippingQuote>('shipping-quotes', { params: { governorate } });
  }

  awaitingShipments(): Observable<AwaitingShipment[]> {
    return this.api.get<AwaitingShipment[]>('shipments/awaiting');
  }
}
