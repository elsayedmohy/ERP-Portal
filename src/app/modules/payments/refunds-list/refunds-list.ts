import { Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { Router } from '@angular/router';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { Observable, filter, finalize } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { CustomAction, DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PAYMENT_ATTEMPT_STATUS_LABELS, PaymentAttemptStatus } from '@shared/data/labels';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { formatMoney } from '@shared/utils/format';
import { Column } from '../../models';
import { ReasonDialog, ReasonDialogData } from '../../orders/reason-dialog/reason-dialog';
import { Refund, RefundQuery } from '../data/models';
import { PaymentsService } from '../data/payments.service';

@Component({
  selector: 'app-refunds-list',
  imports: [...UI, PageHeader, DataTable, EmptyState, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        heading="Refunds"
        subtitle="Refunds the payment provider refused wait here for a person"
        [breadcrumbs]="[{ label: 'Finance' }, { label: 'Refunds' }]"
      />

      <tui-textfield
        tuiChevron
        tuiTextfieldSize="m"
        class="status"
        [tuiTextfieldCleaner]="false"
        [stringify]="statusLabel"
      >
        <label tuiLabel>Status</label>
        <input tuiSelect [formControl]="statusControl" />
        <tui-data-list *tuiDropdown>
          @for (status of statuses; track status) {
            <button tuiOption type="button" [value]="status">{{ statusLabel(status) }}</button>
          }
        </tui-data-list>
      </tui-textfield>

      @let s = refunds;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns()" [rows]="query().pageSize" />
      } @else if (s.error()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.circle-check"
            [heading]="
              query().status === 'RefundFailed' ? 'No refunds need attention' : 'No refunds found'
            "
            message="Choose another status to see other refunds."
          />
        } @else {
          <app-data-table
            [class.refreshing]="s.loading()"
            [columns]="columns()"
            [rows]="rows()"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="[]"
            [customActions]="rowActions"
            (customAction)="act($event.action, $event.id)"
            (pageChange)="onPage($event)"
          />
        }
      }
    </div>
  `,
  styles: `
    .status {
      max-inline-size: 16rem;
    }
  `,
})
export class RefundsList {
  private readonly service = inject(PaymentsService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);

  /** The statuses a payment has once its money has to go back. */
  protected readonly statuses: readonly PaymentAttemptStatus[] = [
    'RefundFailed',
    'NeedsRefund',
    'Refunded',
    'Voided',
    'RefundedManually',
  ];
  protected readonly statusLabel: TuiStringHandler<PaymentAttemptStatus> = (status) =>
    PAYMENT_ATTEMPT_STATUS_LABELS[status];
  protected readonly statusControl = new FormControl<PaymentAttemptStatus>('RefundFailed', {
    nonNullable: true,
  });

  protected readonly query = signal<RefundQuery>({
    page: 1,
    pageSize: 20,
    status: 'RefundFailed',
  });
  protected readonly refunds = listState(this.query, (q) => this.service.refunds(q));
  /** The table identifies rows by `id`. */
  protected readonly rows = computed(() =>
    (this.refunds.data()?.items ?? []).map((refund) => ({ ...refund, id: refund.attemptId })),
  );
  private readonly busy = signal(false);

  private readonly isDone = computed(
    () => !['RefundFailed', 'NeedsRefund'].includes(this.query().status),
  );
  /** Every row has the status chosen above the table, so it gets no column. */
  protected readonly columns = computed<Column<Refund>[]>(() => [
    { key: 'paidAt', label: 'Paid', type: 'datetime' },
    {
      key: 'target',
      label: 'Payment for',
      type: 'strong',
      value: (row) => row.invoiceNumber ?? `Order #${row.orderId?.slice(0, 8)}`,
    },
    { key: 'amount', label: 'Amount', type: 'money' },
    {
      key: 'providerTransactionId',
      label: 'Transaction',
      type: 'mono',
      value: (row) => row.providerTransactionId ?? '—',
    },
    ...(this.isDone()
      ? [{ key: 'refundedAt', label: 'Refunded', type: 'datetime' } satisfies Column<Refund>]
      : []),
    {
      key: 'details',
      label: 'Details',
      value: (row) => row.resolutionNote ?? row.refundError ?? '—',
    },
  ]);

  protected readonly rowActions: CustomAction[] = [
    {
      id: 'retry',
      icon: '@tui.rotate-ccw',
      label: 'Try the refund again',
      visible: (row: Refund) => row.status === 'RefundFailed',
    },
    {
      id: 'resolve',
      icon: '@tui.check',
      label: 'Mark as refunded by hand',
      visible: (row: Refund) => row.status === 'RefundFailed',
    },
    {
      id: 'invoice',
      icon: '@tui.file-text',
      label: 'Open invoice',
      visible: (row: Refund) => !!row.invoiceId && this.permissions.has('invoices.read'),
    },
    {
      id: 'order',
      icon: '@tui.receipt',
      label: 'Open order',
      visible: (row: Refund) => !!row.orderId && this.permissions.has('orders.read'),
    },
  ];

  constructor() {
    this.statusControl.valueChanges.subscribe((status) =>
      this.query.update((q) => ({ ...q, status, page: 1 })),
    );
  }

  protected act(action: string, id: string): void {
    const refund = this.rows().find((row) => row.id === id);
    if (!refund) return;

    switch (action) {
      case 'retry':
        return this.retry(refund);
      case 'resolve':
        return this.resolve(refund);
      case 'invoice':
        return void this.router.navigate(['/invoices', refund.invoiceId]);
      case 'order':
        return void this.router.navigate(['/orders', refund.orderId]);
    }
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  private retry(refund: Refund): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: `Refund ${formatMoney(refund.amount)} again?`,
        size: 's',
        data: {
          content:
            'The payment provider is asked first, so money that already went back is not sent twice.',
          yes: 'Try again',
          no: 'Cancel',
        },
      })
      .pipe(filter(Boolean))
      .subscribe(() =>
        this.run(
          this.service.retryRefund(refund.attemptId),
          'Refund queued. It comes back to this list if it fails again.',
        ),
      );
  }

  private resolve(refund: Refund): void {
    this.dialogs
      .open<string>(new PolymorpheusComponent(ReasonDialog), {
        label: 'Mark as refunded',
        size: 's',
        data: {
          message: `This sends no money. Use it only after ${formatMoney(refund.amount)} went back to the customer another way.`,
          fieldLabel: 'How was it refunded?',
          confirmLabel: 'Mark as refunded',
        } satisfies ReasonDialogData,
      })
      .subscribe((note) =>
        this.run(this.service.resolveRefund(refund.attemptId, note), 'Marked as refunded.'),
      );
  }

  private run(request: Observable<Refund>, done: string): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.alert.success(done);
        this.refresh();
      },
      error: (e) => {
        const error = toApiErrorResponse(e);
        this.alert.error(error.message);
        // Someone else handled it first.
        if (error.code === 'invalid_transition') this.refresh();
      },
    });
  }

  private refresh(): void {
    this.refunds.reload();
    this.service.refreshAttention();
  }
}
