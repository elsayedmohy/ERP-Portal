import { Component, inject, input, signal } from '@angular/core';
import { finalize } from 'rxjs';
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
import { InvoiceDetails } from '../data/models';

@Component({
  selector: 'app-invoice-detail',
  imports: [...UI, PageHeader, PageLoader, ErrorState, StatusBadge, HasPermissionDirective],
  templateUrl: './invoice-detail.html',
  styleUrl: './invoice-detail.scss',
})
export class InvoiceDetail {
  private readonly service = inject(InvoiceService);
  private readonly alert = inject(AlertService);

  readonly id = input.required<string>();

  protected readonly invoice = signal<InvoiceDetails | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly downloading = signal(false);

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
