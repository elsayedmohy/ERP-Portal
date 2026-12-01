import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { FieldError } from '@shared/forms/field-error';
import { requiredText } from '@shared/forms/form-utils';
import { ErrorState } from '@shared/components/error-state/error-state';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { UI } from '@shared/ui';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { Product } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { StockTransfer } from '../data/models';
import { StockService } from '../data/stock.service';

@Component({
  selector: 'app-transfer-detail',
  imports: [
    ...UI,
    DatePipe,
    PageHeader,
    PageLoader,
    ErrorState,
    FieldError,
    HasPermissionDirective,
    StatusBadge,
  ],
  template: `
    <div class="page">
      <app-page-header
        heading="Transfer detail"
        [subtitle]="transfer()?.id ?? ''"
        [breadcrumbs]="[
          { label: 'Stock', link: '/stock/warehouses' },
          { label: 'Transfers', link: '/stock/transfers' },
          { label: 'Detail' },
        ]"
      />
      @if (loading()) {
        <page-loader />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (transfer(); as item) {
        <div tuiCardLarge appearance="outline-grayscale">
          <dl class="details">
            <dt>Status</dt>
            <dd><app-status-badge [status]="statusLabel(item.status)" size="m" /></dd>
            <dt>From</dt>
            <dd>{{ warehouseLabel(item.fromWarehouseId) }}</dd>
            <dt>To</dt>
            <dd>{{ warehouseLabel(item.toWarehouseId) }}</dd>
            <dt>Reason</dt>
            <dd>{{ item.reason }}</dd>
            <dt>Dispatched</dt>
            <dd>{{ item.dispatchedAt | date: 'medium' }}</dd>
            @if (item.receivedAt) {
              <dt>Received</dt>
              <dd>{{ item.receivedAt | date: 'medium' }}</dd>
            }
            @if (item.cancelledAt) {
              <dt>Cancelled</dt>
              <dd>{{ item.cancelledAt | date: 'medium' }} · {{ item.cancelReason }}</dd>
            }
          </dl>

          <header tuiHeader="h5"><h3 tuiTitle>Lines</h3></header>
          <table tuiTable size="m">
            <thead>
              <tr><th tuiTh>Product</th><th tuiTh>SKU</th><th tuiTh class="num">Quantity</th></tr>
            </thead>
            <tbody tuiTbody>
              @for (line of item.lines; track line.productId) {
                <tr>
                  <td tuiTd>{{ productLabel(line.productId) }}</td>
                  <td tuiTd><code>{{ productSku(line.productId) }}</code></td>
                  <td tuiTd class="num">{{ line.quantity }}</td>
                </tr>
              }
            </tbody>
          </table>

          <footer class="actions">
            <a tuiButton appearance="secondary" size="m" routerLink="/stock/transfers">Back</a>
            @if (canAdjust() && item.status === 'InTransit') {
              <button
                *hasPermission="'products.adjust-stock'"
                tuiButton
                size="m"
                iconStart="@tui.check"
                type="button"
                [disabled]="busy()"
                (click)="receive()"
              >Receive</button>
              <button
                *hasPermission="'products.adjust-stock'"
                tuiButton
                appearance="secondary"
                size="m"
                iconStart="@tui.ban"
                type="button"
                (click)="showCancel.set(true)"
              >Cancel transfer</button>
            }
          </footer>
        </div>

        @if (showCancel()) {
          <form tuiCardLarge appearance="outline-grayscale" tuiForm="m" [formGroup]="cancelForm" (ngSubmit)="cancel()">
            <header tuiHeader="h5"><h3 tuiTitle>Cancel transfer</h3></header>
            @if (formError()) {
              <div tuiNotification appearance="negative" size="m">{{ formError() }}</div>
            }
            <tui-textfield>
              <label tuiLabel>Reason</label>
              <input tuiInput formControlName="reason" maxlength="500" />
            </tui-textfield>
            <app-field-error [control]="cancelForm.controls.reason" />
            <footer>
              <button tuiButton appearance="secondary" size="m" type="button" (click)="showCancel.set(false)">Keep open</button>
              <button tuiButton appearance="negative" size="m" type="submit" [disabled]="busy()">Cancel transfer</button>
            </footer>
          </form>
        }
      }
    </div>
  `,
  styles: `
    .details { display: grid; grid-template-columns: 9rem 1fr; gap: 0.5rem 1rem; margin-bottom: 1.5rem; }
    .dt { color: var(--tui-text-secondary); }
    .actions { display: flex; gap: 0.75rem; flex-wrap: wrap; margin-top: 1.5rem; }
  `,
})
export class TransferDetail {
  private readonly service = inject(StockService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly productsService = inject(ProductsService);
  private readonly permissions = inject(PermissionService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  private readonly transferId = this.route.snapshot.paramMap.get('id') ?? '';

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly showCancel = signal(
    this.route.snapshot.queryParamMap.get('action') === 'cancel',
  );
  protected readonly formError = signal<string | null>(null);
  protected readonly transfer = signal<StockTransfer | null>(null);
  protected readonly canAdjust = computed(() => this.permissions.has('products.adjust-stock'));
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
  protected readonly cancelForm = new FormGroup({
    reason: requiredText(500),
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getTransfer(this.transferId).subscribe({
      next: (item) => {
        this.transfer.set(item);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  protected receive(): void {
    if (this.busy()) return;
    this.busy.set(true);
    this.service.receiveTransfer(this.transferId).subscribe({
      next: () => {
        this.busy.set(false);
        this.alert.success('Transfer received. Stock updated.');
        this.load();
      },
      error: (e) => {
        this.busy.set(false);
        this.formError.set(toApiErrorResponse(e).message);
      },
    });
  }

  protected cancel(): void {
    if (this.busy()) return;
    if (this.cancelForm.invalid) {
      this.cancelForm.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.service
      .cancelTransfer(this.transferId, { reason: this.cancelForm.controls.reason.value.trim() })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.showCancel.set(false);
          this.alert.success('Transfer cancelled. Stock returned.');
          void this.router.navigate(['/stock', 'transfers', this.transferId], {
            queryParams: {},
            replaceUrl: true,
          });
          this.load();
        },
        error: (e) => {
          this.busy.set(false);
          this.formError.set(toApiErrorResponse(e).message);
        },
      });
  }

  protected statusLabel(status: StockTransfer['status']): string {
    return { InTransit: 'In transit', Received: 'Received', Cancelled: 'Cancelled' }[status];
  }

  protected warehouseLabel(id: string): string {
    const warehouse = this.warehouses().find((w) => w.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : id;
  }

  protected productLabel(id: string): string {
    return this.products().find((p) => p.id === id)?.name ?? id;
  }

  protected productSku(id: string): string {
    return this.products().find((p) => p.id === id)?.sku ?? '';
  }
}
