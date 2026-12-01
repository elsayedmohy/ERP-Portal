import { Component, inject, signal } from '@angular/core';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column, PageQuery } from '../../models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';

@Component({
  selector: 'app-warehouse-picker',
  imports: [...UI, PageHeader, FilterBar, DataTable, EmptyState, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        heading="Stock by warehouse"
        subtitle="Choose a warehouse to view balances and movements"
        [breadcrumbs]="breadcrumbs"
      />
      <app-filter-bar placeholder="Search warehouses" [value]="query().search ?? ''" (search)="onSearch($event)" />
      @let w = warehouses;
      @if (w.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (w.error() && !w.data()) {
        <app-error-state [message]="w.error()!" (retry)="w.reload()" />
      } @else if (w.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state icon="@tui.factory" heading="No warehouses found" message="Adjust the search or create a warehouse." />
        } @else {
          <app-data-table
            [class.refreshing]="w.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="['view']"
            (pageChange)="onPage($event)"
            baseRoute="/stock/warehouses"
          />
        }
      }
    </div>
  `,
})
export class WarehousePicker {
  private readonly service = inject(WarehousesService);

  protected readonly breadcrumbs = [{ label: 'Stock' }, { label: 'Warehouses' }];
  protected readonly query = signal<PageQuery>({ page: 1, pageSize: 20 });
  protected readonly warehouses = listState(this.query, (q) => this.service.list(q));
  protected readonly columns: Column[] = [
    { key: 'code', label: 'Code', type: 'mono' },
    { key: 'name', label: 'Name', type: 'strong' },
  ];

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }
}
