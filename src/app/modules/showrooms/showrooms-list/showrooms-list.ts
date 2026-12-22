import { Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { DataTable, RowAction } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ShowroomsService } from '../data/showrooms.service';
import { ShowroomQuery } from '../data/models';
import { Column, SortDir } from '../../models';

type ShowroomSort = 'name' | 'email' | 'city' | 'country';

@Component({
  selector: 'app-showrooms-list',
  imports: [
    ...UI,
    PageHeader,
    FilterBar,
    DataTable,
    TableSkeleton,
    EmptyState,
    ErrorState,
    HasPermissionDirective,
  ],
  templateUrl: 'showrooms-list.html',
  styles: `
    .inline-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
  `,
})
export class ShowroomsList {
  private readonly service = inject(ShowroomsService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);
  private readonly permissions = inject(PermissionService);

  protected readonly rowActions = computed<RowAction[]>(() =>
    this.permissions.has('showrooms.write') ? ['view', 'edit', 'delete'] : ['view'],
  );

  protected readonly query = signal<ShowroomQuery>({
    page: 1,
    pageSize: 20,
    sortBy: 'name',
    sortDir: 'asc',
  });
  protected readonly showrooms = listState(this.query, (q) => this.service.list(q));
  protected readonly sortControl = new FormControl<ShowroomSort>('name', { nonNullable: true });
  protected readonly sortDir = signal<SortDir>('asc');
  protected readonly sortOptions: { value: ShowroomSort; label: string }[] = [
    { value: 'name', label: 'Name' },
    { value: 'email', label: 'Email' },
    { value: 'city', label: 'City' },
    { value: 'country', label: 'Country' },
  ];
  protected readonly columns: Column[] = [
    { key: 'name', label: 'Name', type: 'strong' },
    { key: 'email', label: 'Email' },
    { key: 'phoneNumber', label: 'Phone' },
    { key: 'city', label: 'City' },
    { key: 'country', label: 'Country' },
    { key: 'taxId', label: 'Tax ID', type: 'mono' },
  ];

  constructor() {
    this.sortControl.valueChanges.subscribe((sortBy) => {
      this.query.update((q) => ({ ...q, sortBy, page: 1 }));
    });
  }

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected toggleSortDir(): void {
    const sortDir: SortDir = this.sortDir() === 'asc' ? 'desc' : 'asc';
    this.sortDir.set(sortDir);
    this.query.update((q) => ({ ...q, sortDir, page: 1 }));
  }

  protected onDelete(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete showroom?',
        size: 's',
        data: { content: 'The showroom will be archived.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Showroom deleted.');
          this.showrooms.reload();
        },
        error: (e) => this.handleDeleteError(e),
      });
  }

  protected readonly sortStringify: TuiStringHandler<ShowroomSort> = (value) =>
    this.sortOptions.find((option) => option.value === value)?.label ?? '';

  private handleDeleteError(error: unknown): void {
    const apiError = toApiErrorResponse(error);

    if (apiError.code === 'showroom_has_open_business') {
      const openOrders = Number(apiError.extensions?.['openOrders'] ?? 0);
      const unpaidInvoices = Number(apiError.extensions?.['unpaidInvoices'] ?? 0);

      this.dialogs
        .open<boolean>(TUI_CONFIRM, {
          label: 'Showroom has open business',
          size: 's',
          data: {
            content:
              `This showroom has ${openOrders} open order(s) and ` +
              `${unpaidInvoices} unpaid invoice(s). Finish or cancel the orders and ` +
              'settle the invoices before deleting it.',
            yes: 'Close',
            no: 'Cancel',
          },
        })
        .subscribe();
      return;
    }

    this.alert.error(apiError.message);
  }
}
