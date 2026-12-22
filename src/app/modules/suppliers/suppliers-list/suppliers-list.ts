import { Component, computed, inject, signal } from '@angular/core';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { DataTable, RowAction } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import { PAYMENT_TERMS_LABELS, PaymentTerms } from '@shared/data/labels';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column, PageQuery } from '../../models';
import { Supplier } from '../data/models';
import { SuppliersService } from '../data/suppliers.service';

@Component({
  selector: 'app-suppliers-list',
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
        heading="Suppliers"
        subtitle="Vendors you purchase stock from"
        [breadcrumbs]="[{ label: 'Purchasing' }, { label: 'Suppliers' }]"
      >
        <a
          *hasPermission="'purchase-orders.write'"
          tuiButton
          appearance="secondary"
          size="m"
          iconStart="@tui.clipboard-list"
          routerLink="/purchasing/new"
          >New purchase order</a
        >
        <a
          *hasPermission="'suppliers.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          routerLink="new"
          >New supplier</a
        >
      </app-page-header>
      <app-filter-bar
        placeholder="Search by name, email or phone"
        [value]="query().search ?? ''"
        (search)="onSearch($event)"
      />
      @let s = suppliers;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (s.error() && !s.data()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.factory"
            heading="No suppliers yet"
            message="Add a supplier before creating purchase orders."
          >
            <a
              *hasPermission="'suppliers.write'"
              tuiButton
              size="s"
              iconStart="@tui.plus"
              routerLink="new"
              >New supplier</a
            >
          </app-empty-state>
        } @else {
          <app-data-table
            [class.refreshing]="s.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="rowActions()"
            (deleteRow)="remove($event)"
            (pageChange)="onPage($event)"
            baseRoute="/suppliers"
          />
        }
      }
    </div>
  `,
})
export class SuppliersList {
  private readonly service = inject(SuppliersService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  protected readonly query = signal<PageQuery>({ page: 1, pageSize: 20 });
  protected readonly suppliers = listState(this.query, (q) => this.service.list(q));
  protected readonly rowActions = computed<RowAction[]>(() =>
    this.permissions.has('suppliers.write') ? ['edit', 'delete'] : [],
  );
  protected readonly columns: Column<Supplier>[] = [
    { key: 'name', label: 'Supplier', type: 'strong' },
    { key: 'contactName', label: 'Contact', type: 'person' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone', type: 'mono' },
    {
      key: 'paymentTerms',
      label: 'Payment terms',
      value: (row) => PAYMENT_TERMS_LABELS[row.paymentTerms as PaymentTerms],
    },
  ];

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected remove(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete supplier?',
        size: 's',
        data: {
          content: 'Suppliers with purchase orders cannot be deleted.',
          yes: 'Delete',
          no: 'Cancel',
        },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Supplier deleted.');
          this.suppliers.reload();
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
