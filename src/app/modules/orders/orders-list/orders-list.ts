import { Component, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of } from 'rxjs';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import {
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from '@shared/data/labels';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Showroom } from '../../showrooms/data/models';
import { ShowroomsService } from '../../showrooms/data/showrooms.service';
import { Order, OrderQuery } from '../data/models';
import { OrdersService } from '../data/orders.service';

@Component({
  selector: 'app-orders-list',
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
        heading="Sales orders"
        subtitle="Showroom orders and fulfilment status"
        [breadcrumbs]="[{ label: 'Sales' }, { label: 'Orders' }]"
      >
        <a
          *hasPermission="'orders.create'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          routerLink="new"
          >New order</a
        >
      </app-page-header>

      <app-filter-bar
        placeholder="Search by order number"
        [value]="query().search ?? ''"
        (search)="onSearch($event)"
      >
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="statusStringify">
          <input tuiSelect placeholder="All statuses" [formControl]="statusControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All statuses</button>
            @for (status of statuses; track status) {
              <button tuiOption type="button" [value]="status">
                {{ statusStringify(status) }}
              </button>
            }
          </tui-data-list>
        </tui-textfield>

        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="showroomStringify">
          <input tuiSelect placeholder="All showrooms" [formControl]="showroomControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All showrooms</button>
            @for (showroom of showrooms(); track showroom.id) {
              <button tuiOption type="button" [value]="showroom.id">{{ showroom.name }}</button>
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
      </app-filter-bar>

      @let s = orders;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (s.error() && !s.data()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (s.error()) {
          <div tuiNotification appearance="negative" size="m" class="inline-error">
            {{ s.error() }}
            <button tuiLink type="button" (click)="s.reload()">Retry</button>
          </div>
        }

        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.receipt"
            heading="No orders found"
            message="Adjust the filters or create a new order."
          >
            <a
              *hasPermission="'orders.create'"
              tuiButton
              size="s"
              iconStart="@tui.plus"
              routerLink="new"
              >New order</a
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
            [actions]="['view']"
            (pageChange)="onPage($event)"
            baseRoute="/orders"
          />
        }
      }
    </div>
  `,
})
export class OrdersList {
  private readonly service = inject(OrdersService);
  private readonly showroomService = inject(ShowroomsService);

  protected readonly query = signal<OrderQuery>({ page: 1, pageSize: 20 });
  protected readonly orders = listState(this.query, (q) => this.service.list(q));
  protected readonly statuses = ORDER_STATUSES;
  protected readonly showrooms = toSignal(
    this.showroomService.list({ page: 1, pageSize: 100 }).pipe(
      map((result) => result.items),
      catchError(() => of([] as Showroom[])),
    ),
    { initialValue: [] as Showroom[] },
  );
  protected readonly statusControl = new FormControl<OrderStatus | null>(null);
  protected readonly showroomControl = new FormControl<string | null>(null);
  protected readonly fromControl = new FormControl('');
  protected readonly toControl = new FormControl('');

  protected readonly columns: Column<Order>[] = [
    { key: 'id', label: 'Order #', type: 'mono', value: (row) => row.id.slice(0, 8) },
    { key: 'showroomName', label: 'Showroom', type: 'strong' },
    { key: 'orderDate', label: 'Order date' },
    {
      key: 'paymentMethod',
      label: 'Payment',
      value: (row) => PAYMENT_METHOD_LABELS[row.paymentMethod as PaymentMethod],
    },
    {
      key: 'status',
      label: 'Status',
      type: 'badge',
      value: (row) => ORDER_STATUS_LABELS[row.status],
    },
    { key: 'totalAmount', label: 'Total', type: 'money' },
  ];

  constructor() {
    this.statusControl.valueChanges.subscribe((status) => {
      this.query.update((q) => ({ ...q, status: status ?? undefined, page: 1 }));
    });
    this.showroomControl.valueChanges.subscribe((showroomId) => {
      this.query.update((q) => ({ ...q, showroomId: showroomId || undefined, page: 1 }));
    });
    this.fromControl.valueChanges.subscribe((from) => {
      this.query.update((q) => ({ ...q, from: from || undefined, page: 1 }));
    });
    this.toControl.valueChanges.subscribe((to) => {
      this.query.update((q) => ({ ...q, to: to || undefined, page: 1 }));
    });
  }

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected readonly statusStringify: TuiStringHandler<OrderStatus | null> = (status) =>
    status ? ORDER_STATUS_LABELS[status] : 'All statuses';

  protected readonly showroomStringify: TuiStringHandler<string | null> = (id) =>
    this.showrooms().find((showroom) => showroom.id === id)?.name ?? 'All showrooms';
}
