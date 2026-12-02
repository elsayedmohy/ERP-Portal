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

export interface ShipmentVehicle {
  carrierId: string;
  carrierName: string;
  price: number;
  plateNumber: string | null;
  driverPhone: string | null;
}

export interface Shipment {
  id: string;
  orderId: string;
  trackingNumber: string;
  status: 'Booked' | 'Cancelled';
  governorate: Governorate;
  totalCost: number;
  bookedAt: string;
  bookedById: string | null;
  cancelledAt: string | null;
  vehicles: ShipmentVehicle[];
}

export interface BookVehicleRequest {
  carrierId: string;
  plateNumber?: string | null;
  driverPhone?: string | null;
}

export interface BookShipmentRequest {
  vehicles: BookVehicleRequest[];
}
