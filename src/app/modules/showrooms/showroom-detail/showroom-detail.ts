import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import { UI } from '@shared/ui';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { InvoiceQuery } from '../../invoices/data/models';
import { InvoiceService } from '../../invoices/data/invoice.service';
import { Column } from '../../models';
import { OrderQuery } from '../../orders/data/models';
import { OrdersService } from '../../orders/data/orders.service';
import { Showroom } from '../data/models';
import { ShowroomsService } from '../data/showrooms.service';

const ORDERS_TAB = 1;
const INVOICES_TAB = 2;

@Component({
  selector: 'app-showroom-detail',
  imports: [
    ...UI,
    PageHeader,
    DataTable,
    PageLoader,
    EmptyState,
    ErrorState,
    TableSkeleton,
    HasPermissionDirective,
  ],
  templateUrl: './showroom-detail.html',
})
export class ShowroomDetail {
  private readonly showroomService = inject(ShowroomsService);
  private readonly invoiceService = inject(InvoiceService);
  private readonly orderService = inject(OrdersService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly tab = signal(0);
  protected readonly showroom = signal<Showroom | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  private readonly invoicesOpened = signal(false);
  private readonly invoicesPaging = signal({ page: 1, pageSize: 10 });
  protected readonly invoicesQuery = computed<InvoiceQuery | null>(() =>
    this.invoicesOpened()
      ? { ...this.invoicesPaging(), showroomId: this.id(), sortBy: 'invoiceDate', sortDir: 'desc' }
      : null,
  );
  protected readonly invoices = listState(this.invoicesQuery, (q) => this.invoiceService.list(q));

  private readonly ordersOpened = signal(false);
  private readonly ordersPaging = signal({ page: 1, pageSize: 10 });
  protected readonly ordersQuery = computed<OrderQuery | null>(() =>
    this.ordersOpened()
      ? { ...this.ordersPaging(), showroomId: this.id(), sortBy: 'orderDate', sortDir: 'desc' }
      : null,
  );
  protected readonly orders = listState(this.ordersQuery, (q) => this.orderService.list(q));

  protected readonly orderColumns: Column[] = [
    { key: 'id', label: 'Order #', type: 'strong' },
    { key: 'orderDate', label: 'Date' },
    { key: 'status', label: 'Status', type: 'badge' },
    { key: 'totalAmount', label: 'Total', type: 'money' },
  ];
  protected readonly invoiceColumns: Column[] = [
    { key: 'number', label: 'Invoice', type: 'strong', value: (row) => row.number ?? 'Not issued' },
    { key: 'invoiceDate', label: 'Date' },
    { key: 'dueDate', label: 'Due' },
    { key: 'status', label: 'Status', type: 'badge' },
    { key: 'totalAmount', label: 'Total', type: 'money' },
  ];

  ngOnInit(): void {
    this.load();
  }

  protected onTabChange(index: number): void {
    this.tab.set(index);
    if (index === ORDERS_TAB) this.ordersOpened.set(true);
    if (index === INVOICES_TAB) this.invoicesOpened.set(true);
  }

  protected onInvoicesPage(e: { page: number; pageSize: number }): void {
    this.invoicesPaging.set(e);
  }

  protected onOrdersPage(e: { page: number; pageSize: number }): void {
    this.ordersPaging.set(e);
  }

  protected delete(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete showroom?',
        size: 's',
        data: { content: 'The showroom will be archived.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.showroomService.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Showroom deleted.');
          void this.router.navigate(['/showrooms']);
        },
        error: (error) => this.handleDeleteError(error),
      });
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.showroomService.getById(this.id()).subscribe({
      next: (showroom) => {
        this.showroom.set(showroom);
        this.loading.set(false);
      },
      error: (error) => {
        this.loadError.set(toApiErrorResponse(error).message);
        this.loading.set(false);
      },
    });
  }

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
