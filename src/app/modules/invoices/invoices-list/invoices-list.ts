import { Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { PermissionService } from '@core/auth/permission.service';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { RemoteSelect } from '@shared/components/remote-select/remote-select';
import {
  INVOICE_PAYMENT_STATUSES,
  INVOICE_PAYMENT_STATUS_LABELS,
  INVOICE_STATUSES,
  INVOICE_STATUS_LABELS,
  InvoicePaymentStatus,
  InvoiceStatus,
  labelOf,
} from '@shared/data/labels';
import { listState } from '@shared/data/list-state';
import { lookup } from '@shared/data/lookup';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column, PageQuery } from '../../models';
import { Showroom } from '../../showrooms/data/models';
import { ShowroomsService } from '../../showrooms/data/showrooms.service';
import { InvoiceService } from '../data/invoice.service';
import { Invoice, InvoiceQuery } from '../data/models';

@Component({
  selector: 'app-invoices-list',
  imports: [
    ...UI,
    PageHeader,
    FilterBar,
    DataTable,
    EmptyState,
    ErrorState,
    TableSkeleton,
    RemoteSelect,
    HasPermissionDirective,
  ],
  template: `
    <div class="page">
      <app-page-header
        heading="Invoices"
        subtitle="Billing, payments and overdue tracking"
        [breadcrumbs]="[{ label: 'Finance' }, { label: 'Invoices' }]"
      >
        <a
          *hasPermission="'invoices.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          routerLink="new"
          >New invoice</a
        >
      </app-page-header>

      <app-filter-bar
        placeholder="Search by invoice number"
        [value]="query().search ?? ''"
        (search)="filter({ search: $event || undefined })"
      >
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="statusLabel">
          <input tuiSelect placeholder="All statuses" [formControl]="statusControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All statuses</button>
            @for (status of statuses; track status) {
              <button tuiOption type="button" [value]="status">{{ statusLabel(status) }}</button>
            }
          </tui-data-list>
        </tui-textfield>

        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="paymentStatusLabel">
          <input tuiSelect placeholder="All payments" [formControl]="paymentStatusControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All payments</button>
            @for (status of paymentStatuses; track status) {
              <button tuiOption type="button" [value]="status">
                {{ paymentStatusLabel(status) }}
              </button>
            }
          </tui-data-list>
        </tui-textfield>

        @if (canReadShowrooms) {
          <app-remote-select
            placeholder="All showrooms"
            [control]="showroomControl"
            [search]="searchShowroom"
            [getById]="getShowroom"
            [format]="showroomLabel"
          />
        }

        <tui-textfield tuiTextfieldSize="m">
          <label tuiLabel>From</label>
          <input tuiInput type="date" [formControl]="fromControl" />
        </tui-textfield>

        <tui-textfield tuiTextfieldSize="m">
          <label tuiLabel>To</label>
          <input tuiInput type="date" [formControl]="toControl" />
        </tui-textfield>
      </app-filter-bar>

      @let s = invoices;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (s.error()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.file-text"
            heading="No invoices found"
            message="Try adjusting the filters."
          />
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
            baseRoute="/invoices"
          />
        }
      }
    </div>
  `,
})
export class InvoicesList {
  private readonly service = inject(InvoiceService);
  private readonly showroomsService = inject(ShowroomsService);

  protected readonly canReadShowrooms = inject(PermissionService).has('showrooms.read');
  protected readonly statuses = INVOICE_STATUSES;
  protected readonly paymentStatuses = INVOICE_PAYMENT_STATUSES;

  /** The dashboard opens this list on its overdue invoices. */
  private readonly linkedStatus =
    INVOICE_PAYMENT_STATUSES.find(
      (status) => status === inject(ActivatedRoute).snapshot.queryParamMap.get('paymentStatus'),
    ) ?? null;

  protected readonly query = signal<InvoiceQuery>({
    page: 1,
    pageSize: 20,
    paymentStatus: this.linkedStatus,
  });
  protected readonly invoices = listState(this.query, (q) => this.service.list(q));
  private readonly showrooms = lookup(
    computed(() =>
      this.canReadShowrooms
        ? (this.invoices.data()?.items.map((invoice) => invoice.showroomId) ?? [])
        : [],
    ),
    (id) => this.showroomsService.getById(id),
  );

  protected readonly searchShowroom = (query: PageQuery) => this.showroomsService.list(query);
  protected readonly getShowroom = (id: string) => this.showroomsService.getById(id);
  protected readonly showroomLabel = (showroom: Showroom): string => showroom.name;

  protected readonly statusControl = new FormControl<InvoiceStatus | null>(null);
  protected readonly paymentStatusControl = new FormControl<InvoicePaymentStatus | null>(
    this.linkedStatus,
  );
  protected readonly showroomControl = new FormControl<string | null>(null);
  protected readonly fromControl = new FormControl('');
  protected readonly toControl = new FormControl('');

  protected readonly statusLabel: TuiStringHandler<InvoiceStatus | null> = (status) =>
    status ? INVOICE_STATUS_LABELS[status] : 'All statuses';
  protected readonly paymentStatusLabel: TuiStringHandler<InvoicePaymentStatus | null> = (
    status,
  ) => (status ? INVOICE_PAYMENT_STATUS_LABELS[status] : 'All payments');

  protected readonly columns: Column<Invoice>[] = [
    { key: 'number', label: 'Invoice', type: 'strong', value: (row) => row.number ?? 'Not issued' },
    // A showroom user only ever sees their own showroom.
    ...(this.canReadShowrooms
      ? [
          {
            key: 'showroomId',
            label: 'Showroom',
            value: (row: Invoice) => this.showrooms().get(row.showroomId)?.name ?? '—',
          },
        ]
      : []),
    { key: 'invoiceDate', label: 'Invoice date', type: 'date' },
    { key: 'dueDate', label: 'Due date', type: 'date' },
    {
      key: 'status',
      label: 'Status',
      type: 'badge',
      value: (row) => INVOICE_STATUS_LABELS[row.status],
    },
    {
      key: 'paymentStatus',
      label: 'Payment',
      type: 'badge',
      value: (row) => labelOf(INVOICE_PAYMENT_STATUS_LABELS, row.paymentStatus),
    },
    { key: 'totalAmount', label: 'Total', type: 'money' },
    {
      key: 'balance',
      label: 'Balance',
      type: 'money',
      // Nothing is owed on a draft.
      value: (row) => (row.status === 'Issued' ? row.balance : null),
    },
  ];

  constructor() {
    this.statusControl.valueChanges.subscribe((status) => this.filter({ status }));
    this.paymentStatusControl.valueChanges.subscribe((paymentStatus) =>
      this.filter({ paymentStatus }),
    );
    this.showroomControl.valueChanges.subscribe((showroomId) => this.filter({ showroomId }));
    this.fromControl.valueChanges.subscribe((from) => this.filter({ from }));
    this.toControl.valueChanges.subscribe((to) => this.filter({ to }));
  }

  protected filter(change: Partial<InvoiceQuery>): void {
    this.query.update((q) => ({ ...q, ...change, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }
}
