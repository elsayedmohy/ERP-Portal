import { Governorate } from '@shared/data/labels';

export interface CarrierRate {
  governorate: Governorate;
  vehiclePrice: number;
}

export interface Carrier {
  id: string;
  name: string;
  phone: string | null;
  notes: string | null;
  isCompanyFleet: boolean;
  isActive: boolean;
  rates: CarrierRate[];
}

export interface CreateCarrierRequest {
  name: string;
  phone: string;
  notes?: string | null;
}

export interface UpdateCarrierRequest {
  name: string;
  phone?: string | null;
  isActive: boolean;
  notes?: string | null;
}

export interface SetCarrierRateRequest {
  vehiclePrice: number;
}
