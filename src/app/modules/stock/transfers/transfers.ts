import { Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { DataTable, RowAction } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { StockTransfer, StockTransferQuery, StockTransferStatus } from '../data/models';
import { StockService } from '../data/stock.service';

const STATUS_LABELS: Record<StockTransferStatus, string> = {
  InTransit: 'In transit',
  Received: 'Received',
  Cancelled: 'Cancelled',
};

@Component({
  selector: 'app-transfers',
  imports: [
    ...UI,
    PageHeader,
    FilterBar,
    DataTable,
    EmptyState,
    ErrorState,
    TableSkeleton,
    HasPermissionDirective,
  ],
  template: `
    <div class="page">
      <app-page-header
        heading="Stock transfers"
        subtitle="Move stock between warehouses"
        [breadcrumbs]="[{ label: 'Stock', link: '/stock/warehouses' }, { label: 'Transfers' }]"
      >
        <button
          *hasPermission="'products.adjust-stock'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          type="button"
          (click)="create()"
        >
          New transfer
        </button>
      </app-page-header>
      <app-filter-bar placeholder="Search transfers" [value]="query().search ?? ''" (search)="onSearch($event)">
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="statusStringify">
          <input tuiSelect placeholder="All statuses" [formControl]="statusControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All statuses</button>
            @for (status of statuses; track status) {
              <button tuiOption type="button" [value]="status">{{ statusStringify(status) }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="warehouseStringify">
          <input tuiSelect placeholder="All warehouses" [formControl]="warehouseControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All warehouses</button>
            @for (warehouse of warehouses(); track warehouse.id) {
              <button tuiOption type="button" [value]="warehouse.id">{{ warehouse.code }} · {{ warehouse.name }}</button>
            }
          </tui-data-list>
        </tui-textfield>
      </app-filter-bar>
      @let t = transfers;
      @if (t.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (t.error() && !t.data()) {
        <app-error-state [message]="t.error()!" (retry)="t.reload()" />
      } @else if (t.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.arrow-right-left"
            heading="No transfers yet"
            message="Dispatch stock from one warehouse to another."
          />
        } @else {
          <app-data-table
            [class.refreshing]="t.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="rowActions()"
            [customActions]="customActions()"
            (customAction)="onAction($event)"
            (pageChange)="onPage($event)"
            baseRoute="/stock/transfers"
          />
        }
      }
    </div>
  `,
})
export class Transfers {
  private readonly service = inject(StockService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly permissions = inject(PermissionService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly query = signal<StockTransferQuery>({ page: 1, pageSize: 20 });
  protected readonly transfers = listState(this.query, (q) => this.service.listTransfers(q));
  protected readonly warehouses = toSignal(
    this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Warehouse[])),
    ),
    { initialValue: [] as Warehouse[] },
  );
  protected readonly statusControl = new FormControl<StockTransferStatus | null>(null);
  protected readonly warehouseControl = new FormControl<string | null>(null);
  protected readonly statuses = Object.keys(STATUS_LABELS) as StockTransferStatus[];
  protected readonly columns: Column<StockTransfer>[] = [
    { key: 'id', label: 'Transfer', type: 'mono' },
    {
      key: 'fromWarehouseId',
      label: 'From',
      value: (r) => this.warehouseLabel(r.fromWarehouseId),
    },
    { key: 'toWarehouseId', label: 'To', value: (r) => this.warehouseLabel(r.toWarehouseId) },
    { key: 'status', label: 'Status', type: 'badge', value: (r) => STATUS_LABELS[r.status] },
    { key: 'reason', label: 'Reason' },
    { key: 'dispatchedAt', label: 'Dispatched', type: 'datetime' },
    {
      key: 'lines',
      label: 'Units',
      type: 'number',
      value: (r) => r.lines.reduce((sum, line) => sum + line.quantity, 0),
    },
  ];
  protected readonly rowActions = computed<RowAction[]>(() => ['view']);
  protected readonly customActions = computed(() => {
    const canAdjust = this.permissions.has('products.adjust-stock');
    return canAdjust
      ? [
          { id: 'receive', icon: '@tui.check', label: 'Receive' },
          { id: 'cancel', icon: '@tui.ban', label: 'Cancel' },
        ]
      : [];
  });

  constructor() {
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status && STATUS_LABELS[status as StockTransferStatus]) {
      this.statusControl.setValue(status as StockTransferStatus);
      this.query.update((q) => ({ ...q, status: status as StockTransferStatus }));
    }
    this.statusControl.valueChanges.subscribe((value) => {
      this.query.update((q) => ({ ...q, status: value ?? undefined, page: 1 }));
    });
    this.warehouseControl.valueChanges.subscribe((value) => {
      this.query.update((q) => ({ ...q, warehouseId: value ?? undefined, page: 1 }));
    });
  }

  protected create(): void {
    void this.router.navigate(['/stock', 'transfers', 'new']);
  }

  protected onAction(e: { action: string; id: string }): void {
    void this.router.navigate(['/stock', 'transfers', e.id], {
      queryParams: { action: e.action },
    });
  }

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected warehouseLabel(id: string): string {
    const warehouse = this.warehouses().find((w) => w.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : id;
  }

  protected readonly statusStringify: TuiStringHandler<StockTransferStatus | null> = (status) =>
    status ? STATUS_LABELS[status] : 'All statuses';

  protected readonly warehouseStringify: TuiStringHandler<string | null> = (id) =>
    this.warehouseLabel(id ?? '');
}
