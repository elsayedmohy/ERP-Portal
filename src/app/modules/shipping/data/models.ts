import { Governorate, OrderStatus } from '@shared/data/labels';

export interface ShippingQuoteOption {
  carrierId: string;
  carrierName: string;
  isCompanyFleet: boolean;
  available: boolean;
  vehiclePrice: number | null;
  unavailableReason: string | null;
}

export interface ShippingQuote {
  governorate: Governorate;
  cheapestCarrierId: string | null;
  options: ShippingQuoteOption[];
}

export interface AwaitingShipment {
  orderId: string;
  showroomName: string;
  status: OrderStatus;
  orderDate: string;
  shippingGovernorate: Governorate | null;
  shippingAddress: string;
}
