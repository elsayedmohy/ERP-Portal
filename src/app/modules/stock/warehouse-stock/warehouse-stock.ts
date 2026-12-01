import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { catchError, of } from 'rxjs';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { DataTable } from '@shared/components/data-table/data-table';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { StockService } from '../data/stock.service';
import { WarehouseStock, WarehouseStockQuery } from '../data/models';

@Component({
  selector: 'app-warehouse-stock',
  imports: [...UI, PageHeader, FilterBar, DataTable, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        [heading]="warehouse()?.name ?? 'Warehouse stock'"
        subtitle="On-hand, reserved and available quantities"
        [breadcrumbs]="[
          { label: 'Stock', link: '/stock/warehouses' },
          { label: warehouse()?.code ?? 'Warehouse' },
        ]"
      >
        <a tuiButton appearance="secondary" size="m" iconStart="@tui.history" [routerLink]="['/stock', 'warehouses', id(), 'movements']">Movements</a>
      </app-page-header>
      <app-filter-bar placeholder="Search product or SKU" [value]="query()?.search ?? ''" (search)="onSearch($event)">
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="lowStockStringify">
          <input tuiSelect placeholder="All stock" [formControl]="lowStockControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All stock</button>
            <button tuiOption type="button" [value]="true">Below reorder level</button>
          </tui-data-list>
        </tui-textfield>
      </app-filter-bar>

      @let s = stock;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query()?.pageSize ?? 20" />
      } @else if (s.error() && !s.data()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        <app-data-table
          [class.refreshing]="s.loading()"
          [columns]="columns"
          [rows]="page.items"
          [page]="page.page"
          [pageSize]="page.pageSize"
          [total]="page.total"
          [actions]="[]"
          [customActions]="customActions()"
          (customAction)="adjust($event)"
          (pageChange)="onPage($event)"
        />
      }
    </div>
  `,
})
export class WarehouseStockPage {
  private readonly service = inject(StockService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly permissions = inject(PermissionService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly query = signal<WarehouseStockQuery | null>(null);
  protected readonly stock = listState(this.query, (q) => this.service.warehouseStock(this.id(), q));
  protected readonly warehouse = signal<Warehouse | null>(null);
  private currentId: string | null = null;
  protected readonly lowStockControl = new FormControl<boolean | null>(null);
  protected readonly columns: Column<WarehouseStock>[] = [
    { key: 'productName', label: 'Product', type: 'strong' },
    { key: 'sku', label: 'SKU', type: 'mono' },
    { key: 'quantity', label: 'On hand', type: 'number' },
    { key: 'reserved', label: 'Reserved', type: 'number' },
    { key: 'available', label: 'Available', type: 'stock' },
    { key: 'reorderLevel', label: 'Reorder level', type: 'number' },
  ];
  protected readonly customActions = computed(() =>
    this.permissions.has('products.adjust-stock')
      ? [{ id: 'adjust', icon: '@tui.sliders-horizontal', label: 'Adjust stock' }]
      : [],
  );

  constructor() {
    effect(() => {
      const id = this.id();
      if (id === this.currentId) return;
      this.currentId = id;
      this.query.set({ page: 1, pageSize: 20 });
      this.warehousesService.getById(id).pipe(catchError(() => of(null))).subscribe((w) => {
        this.warehouse.set(w);
      });
    });
    this.lowStockControl.valueChanges.subscribe((lowStock) => {
      this.query.update((q) => (q ? { ...q, lowStock: lowStock ?? undefined, page: 1 } : q));
    });
  }

  protected onSearch(search: string): void {
    this.query.update((q) => (q ? { ...q, search: search || undefined, page: 1 } : q));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => (q ? { ...q, ...e } : q));
  }

  protected adjust(e: { action: string; id: string }): void {
    void this.router.navigate(['/products', e.id, 'stock'], {
      queryParams: { warehouseId: this.id() },
    });
  }

  protected readonly lowStockStringify: TuiStringHandler<boolean | null> = (value) =>
    value ? 'Below reorder level' : 'All stock';
}
