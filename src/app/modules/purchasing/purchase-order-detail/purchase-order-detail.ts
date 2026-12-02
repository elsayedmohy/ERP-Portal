import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { PURCHASE_ORDER_STATUS_LABELS, PAYMENT_TERMS_LABELS, PaymentTerms } from '@shared/data/labels';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { UI } from '@shared/ui';
import { Product } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { Supplier } from '../../suppliers/data/models';
import { SuppliersService } from '../../suppliers/data/suppliers.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { PurchaseOrderDetails } from '../data/models';
import { PurchaseOrdersService } from '../data/purchase-orders.service';

@Component({
  selector: 'app-purchase-order-detail',
  imports: [
    ...UI,
    PageHeader,
    PageLoader,
    ErrorState,
    StatusBadge,
    HasPermissionDirective,
  ],
  template: `
    <div class="page">
      <app-page-header
        [heading]="'Purchase order #' + (order()?.id ?? '')"
        [subtitle]="supplierName()"
        [breadcrumbs]="[
          { label: 'Purchasing' },
          { label: 'Purchase orders', link: '/purchasing' },
          { label: order()?.id ?? '' },
        ]"
      >
        @if (order(); as po) {
          @if (po.status === 'Pending' && canUpdateStatus()) {
            <button
              *hasPermission="'purchase-orders.update-status'"
              tuiButton
              appearance="secondary"
              size="m"
              iconStart="@tui.package-check"
              type="button"
              [disabled]="busy()"
              (click)="updateStatus('Received')"
            >Receive</button>
            <button
              *hasPermission="'purchase-orders.update-status'"
              tuiButton
              appearance="secondary"
              size="m"
              iconStart="@tui.ban"
              type="button"
              [disabled]="busy()"
              (click)="updateStatus('Cancelled')"
            >Cancel order</button>
          }
          @if (po.status === 'Pending' && canWrite()) {
            <a
              tuiButton
              appearance="secondary"
              size="m"
              iconStart="@tui.pencil"
              [routerLink]="['/purchasing', po.id, 'edit']"
              >Edit</a
            >
          }
        }
      </app-page-header>

      @if (loading()) {
        <page-loader />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (order(); as po) {
        @if (actionError()) {
          <div tuiNotification appearance="negative" size="m">{{ actionError() }}</div>
        }
        <div class="grid-3">
          <section tuiCardLarge appearance="outline-grayscale" class="span-2">
            <header tuiHeader="h5"><h3 tuiTitle>Line items</h3></header>
            <table tuiTable size="m">
              <thead>
                <tr>
                  <th tuiTh>Product</th>
                  <th tuiTh>SKU</th>
                  <th tuiTh class="num">Quantity</th>
                  <th tuiTh class="num">Unit cost</th>
                  <th tuiTh class="num">Line total</th>
                </tr>
              </thead>
              <tbody tuiTbody>
                @for (line of po.lines; track line.id) {
                  <tr>
                    <td tuiTd>{{ productName(line.productId) }}</td>
                    <td tuiTd><code>{{ productSku(line.productId) }}</code></td>
                    <td tuiTd class="num">{{ line.quantity }}</td>
                    <td tuiTd class="num">{{ line.unitCost | number: '1.2-2' }}</td>
                    <td tuiTd class="num">{{ line.quantity * line.unitCost | number: '1.2-2' }}</td>
                  </tr>
                }
              </tbody>
            </table>
            <footer class="total">
              Total: <strong>{{ po.totalAmount | number: '1.2-2' }}</strong>
            </footer>
          </section>

          <section tuiCardLarge appearance="outline-grayscale">
            <header tuiHeader="h5"><h3 tuiTitle>Summary</h3></header>
            <dl class="dl">
              <dt>Status</dt>
              <dd><app-status-badge [status]="statusLabel(po.status)" /></dd>
              <dt>Supplier</dt>
              <dd>{{ supplierName() }}</dd>
              <dt>Contact</dt>
              <dd>{{ supplier()?.contactName ?? '—' }}</dd>
              <dt>Payment terms</dt>
              <dd>{{ paymentTerms() }}</dd>
              <dt>Warehouse</dt>
              <dd>{{ warehouseLabel() }}</dd>
              <dt>Order date</dt>
              <dd>{{ po.orderDate }}</dd>
              <dt>Expected delivery</dt>
              <dd>{{ po.expectedDelivery }}</dd>
            </dl>
          </section>
        </div>
      }
    </div>
  `,
  styles: `
    .total { margin-top: 1rem; text-align: end; }
    .dl { display: grid; grid-template-columns: auto 1fr; gap: 0.5rem 1rem; }
    .dl dt { color: var(--tui-text-secondary); }
    .dl dd { margin: 0; }
  `,
})
export class PurchaseOrderDetail {
  private readonly service = inject(PurchaseOrdersService);
  private readonly suppliersService = inject(SuppliersService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly productsService = inject(ProductsService);
  private readonly permissions = inject(PermissionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  private readonly orderId = this.route.snapshot.paramMap.get('id') ?? '';

  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly order = signal<PurchaseOrderDetails | null>(null);
  protected readonly suppliers = toSignal(
    this.suppliersService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Supplier[])),
    ),
    { initialValue: [] as Supplier[] },
  );
  protected readonly warehouses = toSignal(
    this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Warehouse[])),
    ),
    { initialValue: [] as Warehouse[] },
  );
  protected readonly products = toSignal(
    this.productsService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Product[])),
    ),
    { initialValue: [] as Product[] },
  );

  protected readonly canWrite = computed(() => this.permissions.has('purchase-orders.write'));
  protected readonly canUpdateStatus = computed(() =>
    this.permissions.has('purchase-orders.update-status'),
  );
  protected readonly supplier = computed(() =>
    this.suppliers().find((item) => item.id === this.order()?.supplierId),
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getById(this.orderId).subscribe({
      next: (order) => {
        this.order.set(order);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  protected updateStatus(status: 'Received' | 'Cancelled'): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);
    this.service.updateStatus(this.orderId, { status }).subscribe({
      next: () => {
        this.busy.set(false);
        this.alert.success(
          status === 'Received' ? 'Purchase order received. Stock added.' : 'Purchase order cancelled.',
        );
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.actionError.set(toApiErrorResponse(e).message);
      },
    });
  }

  protected statusLabel(status: PurchaseOrderDetails['status']): string {
    return PURCHASE_ORDER_STATUS_LABELS[status];
  }

  protected supplierName(): string {
    return this.supplier()?.name ?? '—';
  }

  protected paymentTerms(): string {
    const terms = this.supplier()?.paymentTerms;
    return terms ? PAYMENT_TERMS_LABELS[terms as PaymentTerms] : '—';
  }

  protected warehouseLabel(): string {
    const id = this.order()?.warehouseId;
    const warehouse = this.warehouses().find((item) => item.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : '—';
  }

  protected productName(id: string): string {
    return this.products().find((item) => item.id === id)?.name ?? id;
  }

  protected productSku(id: string): string {
    return this.products().find((item) => item.id === id)?.sku ?? '';
  }
}
