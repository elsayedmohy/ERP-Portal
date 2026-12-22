import { Component, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import {
  WEBHOOK_EVENT_STATUSES,
  WEBHOOK_EVENT_STATUS_LABELS,
  WebhookEventStatus,
} from '@shared/data/labels';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { formatNumber } from '@shared/utils/format';
import { Column } from '../../models';
import { WebhookEvent, WebhookEventQuery } from '../data/models';
import { PaymentsService } from '../data/payments.service';

@Component({
  selector: 'app-webhook-events-list',
  imports: [...UI, PageHeader, FilterBar, DataTable, EmptyState, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        heading="Webhook events"
        subtitle="Messages from the payment provider"
        [breadcrumbs]="[{ label: 'Finance' }, { label: 'Webhook events' }]"
      />

      <app-filter-bar
        placeholder="Search by full transaction ID"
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

        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="signatureLabel">
          <input tuiSelect placeholder="All signatures" [formControl]="signatureControl" />
          <tui-data-list *tuiDropdown>
            @for (valid of [null, true, false]; track valid) {
              <button tuiOption type="button" [value]="valid">{{ signatureLabel(valid) }}</button>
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

      @let s = events;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (s.error()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.webhook"
            heading="No webhook events found"
            message="Try adjusting the filters. The search needs the full transaction ID."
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
            baseRoute="/payments/webhook-events"
          />
        }
      }
    </div>
  `,
})
export class WebhookEventsList {
  private readonly service = inject(PaymentsService);

  protected readonly statuses = WEBHOOK_EVENT_STATUSES;
  protected readonly query = signal<WebhookEventQuery>({ page: 1, pageSize: 20 });
  protected readonly events = listState(this.query, (q) => this.service.webhookEvents(q));

  protected readonly statusControl = new FormControl<WebhookEventStatus | null>(null);
  protected readonly signatureControl = new FormControl<boolean | null>(null);
  protected readonly fromControl = new FormControl('');
  protected readonly toControl = new FormControl('');

  protected readonly statusLabel: TuiStringHandler<WebhookEventStatus | null> = (status) =>
    status ? WEBHOOK_EVENT_STATUS_LABELS[status] : 'All statuses';
  protected readonly signatureLabel: TuiStringHandler<boolean | null> = (valid) =>
    valid === null ? 'All signatures' : valid ? 'Valid signature' : 'Invalid signature';

  protected readonly columns: Column<WebhookEvent>[] = [
    { key: 'receivedAt', label: 'Received', type: 'datetime' },
    {
      key: 'status',
      label: 'Status',
      type: 'badge',
      value: (row) => WEBHOOK_EVENT_STATUS_LABELS[row.status],
    },
    {
      key: 'providerEventId',
      label: 'Transaction',
      type: 'mono',
      value: (row) => row.providerEventId ?? '—',
    },
    { key: 'invoiceNumber', label: 'Invoice', value: (row) => row.invoiceNumber ?? '—' },
    {
      key: 'amount',
      label: 'Amount',
      // A wrong currency is one of the reasons an event ends up here.
      value: (row) =>
        row.amount === null ? '—' : `${row.currency ?? ''} ${formatNumber(row.amount, 2)}`,
    },
    {
      key: 'result',
      label: 'Result',
      value: (row) => row.result ?? row.rejectionReason ?? '—',
    },
  ];

  constructor() {
    this.statusControl.valueChanges.subscribe((status) => this.filter({ status }));
    this.signatureControl.valueChanges.subscribe((signatureValid) =>
      this.filter({ signatureValid }),
    );
    this.fromControl.valueChanges.subscribe((from) => this.filter({ from }));
    this.toControl.valueChanges.subscribe((to) => this.filter({ to }));
  }

  protected filter(change: Partial<WebhookEventQuery>): void {
    this.query.update((q) => ({ ...q, ...change, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }
}
