import { PaymentTerms } from '@shared/data/labels';

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  email: string;
  phone: string;
  paymentTerms: PaymentTerms;
}

export interface SupplierRequest {
  name: string;
  contactName: string;
  email: string;
  phone: string;
  paymentTerms: PaymentTerms;
}
