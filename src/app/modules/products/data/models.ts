import { PageQuery } from '../../models';
import { Category } from '../../categories/data/models';

export interface Material {
  id: string;
  name: string;
}

export interface ProductQuery extends PageQuery {
  minPrice?: number | null;
  maxPrice?: number | null;
  categoryId?: string | null;
  materialId?: string | null;
}

export interface ProductRequest {
  name: string;
  categoryId: string;
  sku: string;
  costPrice?: number | null;
  unitPrice: number;
  reorderLevel: number;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  materialId?: string | null;
}

export interface Product {
  id: string;
  name: string;
  categoryId: string;
  sku: string;
  costPrice: number | null;
  unitPrice: number;
  stockQuantity: number;
  reorderLevel: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  weightKg: number | null;
  materialId: string | null;
}

/** What the list and the details response share, enough to pick a product. */
export type ProductOption = Pick<Product, 'id' | 'name' | 'sku' | 'unitPrice'>;

export interface ProductDetails {
  id: string;
  name: string;
  category: Category;
  sku: string;
  costPrice: number | null;
  unitPrice: number;
  stockQuantity: number;
  reorderLevel: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  weightKg: number | null;
  material: Material | null;
}

export interface ProductPriceChange {
  oldUnitPrice: number;
  newUnitPrice: number;
  oldCostPrice: number | null;
  newCostPrice: number | null;
  changedById: string;
  changedAt: string;
}
