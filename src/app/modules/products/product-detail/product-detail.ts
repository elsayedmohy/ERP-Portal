import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { UI } from '@shared/ui';
import { ProductDetails, ProductPriceChange } from '../data/models';
import { ProductsService } from '../data/products.service';

@Component({
  selector: 'app-product-detail',
  imports: [...UI, PageHeader, PageLoader, ErrorState, EmptyState, HasPermissionDirective],
  templateUrl: './product-detail.html',
})
export class ProductDetail {
  private readonly service = inject(ProductsService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly product = signal<ProductDetails | null>(null);
  protected readonly history = signal<ProductPriceChange[]>([]);
  protected readonly historyLoading = signal(false);
  protected readonly canViewCost = this.permissions.has('products.view-cost');

  ngOnInit(): void {
    this.load();
  }

  protected delete(): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete product?',
        size: 's',
        data: { content: 'The product will be deleted.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(this.id())),
      )
      .subscribe({
        next: () => {
          this.alert.success('Product deleted.');
          void this.router.navigate(['/products']);
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.service.getById(this.id()).subscribe({
      next: (product) => {
        this.product.set(product);
        this.loading.set(false);
        this.loadHistory();
      },
      error: (e) => {
        this.loadError.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  private loadHistory(): void {
    this.historyLoading.set(true);
    this.service.getPriceHistory(this.id()).subscribe({
      next: (history) => {
        this.history.set(history);
        this.historyLoading.set(false);
      },
      error: () => {
        this.history.set([]);
        this.historyLoading.set(false);
      },
    });
  }
}
