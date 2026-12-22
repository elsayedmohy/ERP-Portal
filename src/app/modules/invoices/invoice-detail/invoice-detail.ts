import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import {
  EMPTY,
  Observable,
  catchError,
  exhaustMap,
  filter,
  finalize,
  interval,
  take,
  takeUntil,
  timer,
} from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import {
  INVOICE_PAYMENT_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
} from '@shared/data/labels';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { saveFile } from '@shared/utils/save-file';
import { UI } from '@shared/ui';
import { InvoiceService } from '../data/invoice.service';
import { CreditNoteDialog } from '../credit-note-dialog/credit-note-dialog';
import { CreditNote, InvoiceDetails, OnlinePayment } from '../data/models';
import { PaymentDialog } from '../payment-dialog/payment-dialog';

/** Closing mid-save would leave the old balance on screen and invite a second payment. */
const SAVING_DIALOG = { closable: false, dismissible: false };
const POLL_EVERY = 5_000;
/** The API hands out the same payment page for this long. */
const PAYMENT_PAGE_LIFETIME = 30 * 60_000;

@Component({
  selector: 'app-invoice-detail',
  imports: [...UI, PageHeader, PageLoader, ErrorState, StatusBadge, HasPermissionDirective],
  templateUrl: './invoice-detail.html',
  styleUrl: './invoice-detail.scss',
})
export class InvoiceDetail {
  private readonly service = inject(InvoiceService);
  private readonly alert = inject(AlertService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly id = input.required<string>();

  protected readonly invoice = signal<InvoiceDetails | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly downloading = signal(false);
  protected readonly busy = signal(false);
  /** The payment page opened from here, while its result is awaited. */
  protected readonly onlinePayment = signal<OnlinePayment | null>(null);

  /** An invoice that came from an order is managed through the order. */
  protected readonly canEditDraft = computed(() => {
    const invoice = this.invoice();
    return (
      invoice?.status === 'Draft' && !invoice.orderId && this.permissions.has('invoices.write')
    );
  });
  private readonly isOwed = computed(() => {
    const invoice = this.invoice();
    return invoice?.status === 'Issued' && invoice.balance > 0;
  });
  protected readonly canRecordPayment = computed(
    () => this.isOwed() && this.permissions.has('invoices.pay'),
  );
  protected readonly canPayOnline = computed(
    () => this.isOwed() && !this.onlinePayment() && this.permissions.has('invoices.pay-online'),
  );
  protected readonly canCredit = computed(() => {
    const invoice = this.invoice();
    return (
      invoice?.status === 'Issued' &&
      invoice.creditedAmount < invoice.totalAmount &&
      this.permissions.has('invoices.write')
    );
  });

  protected readonly statusLabels = INVOICE_STATUS_LABELS;
  protected readonly paymentStatusLabels = INVOICE_PAYMENT_STATUS_LABELS;
  protected readonly methodLabels = PAYMENT_METHOD_LABELS;

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service
      .getById(this.id())
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (invoice) => this.invoice.set(invoice),
        error: (e) => this.error.set(toApiErrorResponse(e).message),
      });
  }

  protected issue(invoice: InvoiceDetails): void {
    this.confirm(
      'Issue invoice?',
      'It gets its number and can no longer be edited or deleted. Mistakes are corrected with a credit note.',
      'Issue',
      () => this.service.issue(invoice.id),
      (issued) => {
        this.alert.success(`Invoice ${issued.number} issued.`);
        this.load();
      },
    );
  }

  protected delete(invoice: InvoiceDetails): void {
    this.confirm(
      'Delete draft?',
      'The draft will be permanently deleted.',
      'Delete',
      () => this.service.delete(invoice.id),
      () => {
        this.alert.success('Draft deleted.');
        void this.router.navigate(['/invoices']);
      },
    );
  }

  protected recordPayment(invoice: InvoiceDetails): void {
    this.dialogs
      .open<InvoiceDetails>(new PolymorpheusComponent(PaymentDialog), {
        label: 'Record payment',
        size: 's',
        ...SAVING_DIALOG,
        data: invoice,
      })
      .subscribe((updated) => {
        this.invoice.set(updated);
        this.alert.success('Payment recorded.');
      });
  }

  protected credit(invoice: InvoiceDetails): void {
    this.dialogs
      .open<CreditNote>(new PolymorpheusComponent(CreditNoteDialog), {
        label: 'Issue credit note',
        size: 'm',
        ...SAVING_DIALOG,
        data: invoice,
      })
      .subscribe((note) => {
        this.alert.success(`Credit note ${note.number} issued.`);
        this.load();
      });
  }

  protected payOnline(invoice: InvoiceDetails): void {
    this.run(this.service.startOnlinePayment(invoice.id), (payment) => {
      this.onlinePayment.set(payment);
      this.waitForPayment(invoice);
    });
  }

  /** Coming back from the payment page proves nothing: only the invoice says that money arrived. */
  private waitForPayment(before: InvoiceDetails): void {
    interval(POLL_EVERY)
      .pipe(
        takeUntil(timer(PAYMENT_PAGE_LIFETIME)),
        exhaustMap(() => this.service.getById(before.id).pipe(catchError(() => EMPTY))),
        filter((invoice) => invoice.amountPaid > before.amountPaid),
        take(1),
        finalize(() => this.onlinePayment.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((invoice) => {
        this.invoice.set(invoice);
        this.alert.success('Payment received.');
      });
  }

  private confirm<T>(
    label: string,
    content: string,
    yes: string,
    request: () => Observable<T>,
    done: (result: T) => void,
  ): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, { label, size: 's', data: { content, yes, no: 'Cancel' } })
      .pipe(filter(Boolean))
      .subscribe(() => this.run(request(), done));
  }

  private run<T>(request: Observable<T>, done: (result: T) => void): void {
    if (this.busy()) return;
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: done,
      error: (e) => this.alert.error(toApiErrorResponse(e).message),
    });
  }

  protected downloadPdf(invoice: InvoiceDetails): void {
    this.downloading.set(true);
    this.service
      .downloadPdf(invoice.id)
      .pipe(finalize(() => this.downloading.set(false)))
      .subscribe({
        next: (pdf) => saveFile(pdf, `invoice-${invoice.number ?? invoice.id}.pdf`),
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
