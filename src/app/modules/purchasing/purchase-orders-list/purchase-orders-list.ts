import { Component, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of } from 'rxjs';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import {
  PURCHASE_ORDER_STATUSES,
  PURCHASE_ORDER_STATUS_LABELS,
  PurchaseOrderStatus,
} from '@shared/data/labels';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Supplier } from '../../suppliers/data/models';
import { SuppliersService } from '../../suppliers/data/suppliers.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { PurchaseOrder, PurchaseOrderQuery } from '../data/models';
import { PurchaseOrdersService } from '../data/purchase-orders.service';

@Component({
  selector: 'app-purchase-orders-list',
  imports: [
    ...UI,
    PageHeader,
    DataTable,
    EmptyState,
    ErrorState,
    TableSkeleton,
    HasPermissionDirective,
  ],
  template: `
    <div class="page">
      <app-page-header
        heading="Purchase orders"
        subtitle="Stock ordered from suppliers"
        [breadcrumbs]="[{ label: 'Purchasing' }, { label: 'Purchase orders' }]"
      >
        <a
          *hasPermission="'purchase-orders.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          routerLink="new"
          >New purchase order</a
        >
      </app-page-header>

      <div class="filters">
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="supplierStringify">
          <input tuiSelect placeholder="All suppliers" [formControl]="supplierControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All suppliers</button>
            @for (supplier of suppliers(); track supplier.id) {
              <button tuiOption type="button" [value]="supplier.id">{{ supplier.name }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="statusStringify">
          <input tuiSelect placeholder="All statuses" [formControl]="statusControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All statuses</button>
            @for (status of statuses; track status) {
              <button tuiOption type="button" [value]="status">{{ statusStringify(status) }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        <tui-textfield tuiTextfieldSize="m">
          <label tuiLabel>From</label>
          <input tuiInput type="date" [formControl]="fromControl" />
        </tui-textfield>
        <tui-textfield tuiTextfieldSize="m">
          <label tuiLabel>To</label>
          <input tuiInput type="date" [formControl]="toControl" />
        </tui-textfield>
      </div>

      @let o = orders;
      @if (o.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (o.error() && !o.data()) {
        <app-error-state [message]="o.error()!" (retry)="o.reload()" />
      } @else if (o.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.clipboard-list"
            heading="No purchase orders found"
            message="Adjust the filters or create a purchase order."
          >
            <a
              *hasPermission="'purchase-orders.write'"
              tuiButton
              size="s"
              iconStart="@tui.plus"
              routerLink="new"
              >New purchase order</a
            >
          </app-empty-state>
        } @else {
          <app-data-table
            [class.refreshing]="o.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="['view']"
            (pageChange)="onPage($event)"
            baseRoute="/purchasing"
          />
        }
      }
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
      margin-bottom: 1rem;
    }
    .filters > * {
      flex: 0 1 14rem;
    }
  `,
})
export class PurchaseOrdersList {
  private readonly service = inject(PurchaseOrdersService);
  private readonly suppliersService = inject(SuppliersService);
  private readonly warehousesService = inject(WarehousesService);

  protected readonly query = signal<PurchaseOrderQuery>({ page: 1, pageSize: 20 });
  protected readonly orders = listState(this.query, (q) => this.service.list(q));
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
  protected readonly supplierControl = new FormControl<string | null>(null);
  protected readonly statusControl = new FormControl<PurchaseOrderStatus | null>(null);
  protected readonly fromControl = new FormControl('');
  protected readonly toControl = new FormControl('');
  protected readonly statuses = PURCHASE_ORDER_STATUSES;
  protected readonly columns: Column<PurchaseOrder>[] = [
    { key: 'id', label: 'PO #', type: 'mono' },
    { key: 'supplierId', label: 'Supplier', value: (row) => this.supplierName(row.supplierId) },
    { key: 'warehouseId', label: 'Warehouse', value: (row) => this.warehouseLabel(row.warehouseId) },
    { key: 'orderDate', label: 'Order date' },
    { key: 'expectedDelivery', label: 'Expected delivery' },
    {
      key: 'status',
      label: 'Status',
      type: 'badge',
      value: (row) => PURCHASE_ORDER_STATUS_LABELS[row.status],
    },
    { key: 'totalAmount', label: 'Total', type: 'money' },
  ];

  constructor() {
    this.supplierControl.valueChanges.subscribe((supplierId) => {
      this.query.update((q) => ({ ...q, supplierId: supplierId || undefined, page: 1 }));
    });
    this.statusControl.valueChanges.subscribe((status) => {
      this.query.update((q) => ({ ...q, status: status ?? undefined, page: 1 }));
    });
    this.fromControl.valueChanges.subscribe((from) => {
      this.query.update((q) => ({ ...q, from: from || undefined, page: 1 }));
    });
    this.toControl.valueChanges.subscribe((to) => {
      this.query.update((q) => ({ ...q, to: to || undefined, page: 1 }));
    });
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected supplierName(id: string): string {
    return this.suppliers().find((s) => s.id === id)?.name ?? id;
  }

  protected warehouseLabel(id: string): string {
    const warehouse = this.warehouses().find((w) => w.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : id;
  }

  protected readonly supplierStringify: TuiStringHandler<string | null> = (id) =>
    this.supplierName(id ?? '');

  protected readonly statusStringify: TuiStringHandler<PurchaseOrderStatus | null> = (status) =>
    status ? PURCHASE_ORDER_STATUS_LABELS[status] : 'All statuses';
}
