import { Component, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { Observable, catchError, of } from 'rxjs';
import { DataTable } from '@shared/components/data-table/data-table';
import { ErrorState } from '@shared/components/error-state/error-state';
import { RemoteSelect } from '@shared/components/remote-select/remote-select';
import { PageHeader } from '@shared/components/page-header/page-header';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column, PageQuery, PagedResult } from '../../models';
import { ProductOption } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { StockMovementQuery, StockMovementType } from '../data/models';
import { StockService } from '../data/stock.service';

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  OpeningBalance: 'Opening balance',
  PurchaseReceipt: 'Purchase receipt',
  SalesIssue: 'Sales issue',
  SalesReversal: 'Sales reversal',
  Adjustment: 'Adjustment',
  TransferOut: 'Transfer out',
  TransferIn: 'Transfer in',
  TransferReturn: 'Transfer return',
};

@Component({
  selector: 'app-stock-movements',
  imports: [...UI, RemoteSelect, PageHeader, DataTable, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        [heading]="warehouse()?.name ?? 'Stock movements'"
        subtitle="Ledger with running balance"
        [breadcrumbs]="[
          { label: 'Stock', link: '/stock/warehouses' },
          { label: warehouse()?.code ?? 'Warehouse', link: '/stock/warehouses/' + warehouseId },
          { label: 'Movements' },
        ]"
      />
      <div class="filters">
        <app-remote-select
          placeholder="All products"
          [control]="productControl"
          [search]="searchProduct"
          [getById]="getProduct"
          [format]="productLabel"
        />
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="typeStringify">
          <input tuiSelect placeholder="All types" [formControl]="typeControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All types</button>
            @for (type of movementTypes; track type) {
              <button tuiOption type="button" [value]="type">{{ typeStringify(type) }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        <tui-textfield tuiTextfieldSize="m">
          <input tuiInput placeholder="Reference ID" [formControl]="referenceControl" />
        </tui-textfield>
        <tui-textfield tuiTextfieldSize="m">
          <input tuiInput type="date" [formControl]="fromControl" />
        </tui-textfield>
        <tui-textfield tuiTextfieldSize="m">
          <input tuiInput type="date" [formControl]="toControl" />
        </tui-textfield>
      </div>

      @let m = movements;
      @if (m.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (m.error() && !m.data()) {
        <app-error-state [message]="m.error()!" (retry)="m.reload()" />
      } @else if (m.data(); as page) {
        <app-data-table
          [class.refreshing]="m.loading()"
          [columns]="columns"
          [rows]="page.items"
          [page]="page.page"
          [pageSize]="page.pageSize"
          [total]="page.total"
          [actions]="[]"
          (pageChange)="onPage($event)"
        />
      }
    </div>
  `,
})
export class StockMovements {
  private readonly service = inject(StockService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly productsService = inject(ProductsService);
  private readonly route = inject(ActivatedRoute);

  protected readonly warehouseId = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly query = signal<StockMovementQuery>({ page: 1, pageSize: 20 });
  protected readonly movements = listState(this.query, (q) => this.service.movements(this.warehouseId, q));
  protected readonly warehouse = toSignal(
    this.warehousesService.getById(this.warehouseId).pipe(catchError(() => of(null))),
    { initialValue: null as Warehouse | null },
  );
  protected readonly searchProduct = (query: PageQuery): Observable<PagedResult<ProductOption>> =>
    this.productsService.list(query);
  protected readonly getProduct = (id: string): Observable<ProductOption> =>
    this.productsService.getById(id);
  protected readonly productLabel = (product: ProductOption): string => `${product.name} · ${product.sku}`;

  protected readonly productControl = new FormControl<string | null>(null);
  protected readonly typeControl = new FormControl<StockMovementType | null>(null);
  protected readonly referenceControl = new FormControl('');
  protected readonly fromControl = new FormControl('');
  protected readonly toControl = new FormControl('');
  protected readonly movementTypes = Object.keys(MOVEMENT_LABELS) as StockMovementType[];

  protected readonly columns: Column[] = [
    { key: 'productName', label: 'Product', type: 'strong' },
    { key: 'sku', label: 'SKU', type: 'mono' },
    { key: 'type', label: 'Type', value: (r: any) => MOVEMENT_LABELS[r.type as StockMovementType] ?? r.type },
    { key: 'quantity', label: 'Change', type: 'number' },
    { key: 'balanceAfter', label: 'Balance after', type: 'number' },
    { key: 'reason', label: 'Reason' },
    { key: 'createdByName', label: 'By' },
    { key: 'createdAt', label: 'At', type: 'datetime' },
  ];

  constructor() {
    this.productControl.valueChanges.subscribe((productId) => {
      this.query.update((q) => ({ ...q, productId: productId || undefined, page: 1 }));
    });
    this.typeControl.valueChanges.subscribe((type) => {
      this.query.update((q) => ({ ...q, type: type ?? undefined, page: 1 }));
    });
    this.referenceControl.valueChanges.subscribe((referenceId) => {
      this.query.update((q) => ({ ...q, referenceId: referenceId?.trim() || undefined, page: 1 }));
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

  protected readonly typeStringify: TuiStringHandler<StockMovementType | null> = (type) =>
    type ? MOVEMENT_LABELS[type] : 'All types';
}
