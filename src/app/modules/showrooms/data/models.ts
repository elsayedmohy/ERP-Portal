import { PageQuery } from '../../models';

export interface Showroom {
  id: string;
  name: string;
  email: string | null;
  phoneNumber: string;
  address: string;
  city: string;
  country: string;
  taxId: string;
}

export interface ShowroomRequest {
  name: string;
  email: string | null;
  phoneNumber: string;
  address: string;
  city: string;
  country: string;
  taxId: string;
}

export type ShowroomQuery = PageQuery;
