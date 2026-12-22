import { Component, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { LowStockQuery } from '../data/models';
import { StockService } from '../data/stock.service';

@Component({
  selector: 'app-low-stock',
  imports: [...UI, PageHeader, FilterBar, DataTable, EmptyState, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        heading="Low stock"
        subtitle="Products below their reorder level"
        [breadcrumbs]="[{ label: 'Stock', link: '/stock/warehouses' }, { label: 'Low stock' }]"
      />
      <app-filter-bar placeholder="Search product or SKU" [value]="query().search ?? ''" (search)="onSearch($event)">
        @if (canReadWarehouses) {
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="warehouseStringify">
          <input tuiSelect placeholder="All warehouses" [formControl]="warehouseControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All warehouses</button>
            @for (warehouse of warehouses(); track warehouse.id) {
              <button tuiOption type="button" [value]="warehouse.id">{{ warehouse.code }} · {{ warehouse.name }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        }
      </app-filter-bar>
      @let l = lowStock;
      @if (l.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (l.error() && !l.data()) {
        <app-error-state [message]="l.error()!" (retry)="l.reload()" />
      } @else if (l.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state icon="@tui.package-check" heading="No low stock items" message="All products are above their reorder level." />
        } @else {
          <app-data-table
            [class.refreshing]="l.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="[]"
            (pageChange)="onPage($event)"
            baseRoute="/stock/warehouses"
          />
        }
      }
    </div>
  `,
})
export class LowStock {
  private readonly service = inject(StockService);
  private readonly warehousesService = inject(WarehousesService);

  protected readonly canReadWarehouses = inject(PermissionService).has('warehouses.read');
  protected readonly query = signal<LowStockQuery>({ page: 1, pageSize: 20 });
  protected readonly lowStock = listState(this.query, (q) => this.service.lowStock(q));
  protected readonly warehouseControl = new FormControl<string | null>(null);
  protected readonly warehouses = toSignal(
    this.canReadWarehouses
      ? this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
          map((r) => r.items),
          catchError(() => of([] as Warehouse[])),
        )
      : of([] as Warehouse[]),
    { initialValue: [] as Warehouse[] },
  );
  protected readonly columns: Column[] = [
    { key: 'warehouseCode', label: 'Warehouse', type: 'mono' },
    { key: 'productName', label: 'Product', type: 'strong' },
    { key: 'sku', label: 'SKU', type: 'mono' },
    { key: 'quantity', label: 'On hand', type: 'number' },
    { key: 'reserved', label: 'Reserved', type: 'number' },
    { key: 'available', label: 'Available', type: 'stock' },
    { key: 'reorderLevel', label: 'Reorder level', type: 'number' },
    { key: 'shortage', label: 'Shortage', type: 'number' },
  ];

  constructor() {
    this.warehouseControl.valueChanges.subscribe((warehouseId) => {
      this.query.update((q) => ({ ...q, warehouseId: warehouseId ?? undefined, page: 1 }));
    });
  }

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected readonly warehouseStringify: TuiStringHandler<string | null> = (id) => {
    const warehouse = this.warehouses().find((w) => w.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : 'All warehouses';
  };
}
