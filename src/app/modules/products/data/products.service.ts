import { inject, Service } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from '@core/http/api.service';
import { PagedResult } from '../../models';
import {
  Product,
  ProductDetails,
  ProductPriceChange,
  ProductQuery,
  ProductRequest,
} from './models';

@Service()
export class ProductsService {
  private readonly api = inject(ApiService);

  list(query: ProductQuery | null): Observable<PagedResult<Product>> {
    return this.api.get<PagedResult<Product>>('products', { params: query ?? undefined });
  }

  getById(id: string): Observable<ProductDetails> {
    return this.api.get<ProductDetails>(`products/${id}`);
  }

  create(payload: ProductRequest): Observable<Product> {
    return this.api.post<Product>('products', payload);
  }

  update(id: string, payload: ProductRequest): Observable<Product> {
    return this.api.put<Product>(`products/${id}`, payload);
  }

  delete(id: string): Observable<void> {
    return this.api.delete<void>(`products/${id}`);
  }

  getPriceHistory(id: string): Observable<ProductPriceChange[]> {
    return this.api.get<ProductPriceChange[]>(`products/${id}/price-history`);
  }
}
