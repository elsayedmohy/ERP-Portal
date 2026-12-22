import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { EMPTY, catchError, exhaustMap, finalize, interval, takeWhile } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { PageHeader } from '@shared/components/page-header/page-header';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import { EXPORT_STATUS_LABELS } from '@shared/data/labels';
import { UI } from '@shared/ui';
import { formatNumber, todayDateOnly } from '@shared/utils/format';
import { saveFile } from '@shared/utils/save-file';
import { ExportsService } from '../data/exports.service';
import { ExportJob } from '../data/models';

const POLL_EVERY = 2_000;
/** The API accepts no year before this one. */
const FIRST_YEAR = 2000;

const isOpen = (job: ExportJob): boolean => job.status === 'Pending' || job.status === 'Running';

@Component({
  selector: 'app-invoice-export',
  imports: [...UI, PageHeader, StatusBadge],
  template: `
    <div class="page">
      <app-page-header
        heading="Invoice export"
        subtitle="Every numbered invoice of one year in an Excel file"
        [breadcrumbs]="[{ label: 'Finance' }, { label: 'Invoice export' }]"
      />

      <section tuiCardLarge appearance="outline-grayscale" class="card">
        <div class="start">
          <tui-textfield tuiChevron tuiTextfieldSize="m" [tuiTextfieldCleaner]="false">
            <label tuiLabel>Year</label>
            <input tuiSelect [formControl]="year" />
            <tui-data-list *tuiDropdown>
              @for (option of years; track option) {
                <button tuiOption type="button" [value]="option">{{ option }}</button>
              }
            </tui-data-list>
          </tui-textfield>
          <button
            tuiButton
            size="m"
            type="button"
            iconStart="@tui.file-spreadsheet"
            [disabled]="working()"
            (click)="start()"
          >
            {{ working() ? 'Exporting…' : 'Start export' }}
          </button>
        </div>
        <p class="muted hint">
          Stay on this page until you have downloaded the file. Past exports are not listed, so if
          you leave, you have to start again.
        </p>

        @if (job(); as job) {
          <dl class="dl" aria-live="polite">
            <dt>Year</dt>
            <dd>{{ job.year }}</dd>
            <dt>Status</dt>
            <dd><app-status-badge [status]="statusLabels[job.status]" /></dd>
            @if (job.status === 'Completed') {
              <dt>Invoices</dt>
              <dd>{{ job.rowCount | number }}</dd>
              <dt>File size</dt>
              <dd>{{ fileSize(job) }}</dd>
            }
          </dl>
          @if (job.error) {
            <div tuiNotification appearance="negative" size="m">{{ job.error }}</div>
          }
          @if (job.status === 'Completed') {
            <div>
              <button
                tuiButton
                size="m"
                type="button"
                iconStart="@tui.download"
                [disabled]="downloading()"
                (click)="download(job)"
              >
                {{ downloading() ? 'Downloading…' : 'Download Excel file' }}
              </button>
            </div>
          }
        }
      </section>
    </div>
  `,
  styles: `
    .card {
      max-inline-size: 40rem;
    }
    .start tui-textfield {
      inline-size: 10rem;
    }
    .start {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
    }
    .hint {
      margin: 0;
    }
  `,
})
export class InvoiceExport {
  private readonly service = inject(ExportsService);
  private readonly alert = inject(AlertService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly thisYear = Number(todayDateOnly().slice(0, 4));
  protected readonly years = Array.from(
    { length: this.thisYear - FIRST_YEAR + 1 },
    (_, i) => this.thisYear - i,
  );
  protected readonly year = new FormControl(this.thisYear, { nonNullable: true });

  protected readonly job = signal<ExportJob | null>(null);
  private readonly starting = signal(false);
  protected readonly working = computed(() => {
    const job = this.job();
    return this.starting() || (!!job && isOpen(job));
  });
  protected readonly downloading = signal(false);
  protected readonly statusLabels = EXPORT_STATUS_LABELS;

  protected fileSize(job: ExportJob): string {
    return `${formatNumber(Math.ceil((job.fileSize ?? 0) / 1024))} KB`;
  }

  protected start(): void {
    this.starting.set(true);
    this.service
      .startInvoices(this.year.value)
      .pipe(finalize(() => this.starting.set(false)))
      .subscribe({
        next: (job) => {
          this.job.set(job);
          this.poll(job.id);
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }

  private poll(id: string): void {
    interval(POLL_EVERY)
      .pipe(
        // One failed check is no reason to lose the export: the next one tries again.
        exhaustMap(() => this.service.getById(id).pipe(catchError(() => EMPTY))),
        takeWhile(isOpen, true),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((job) => this.job.set(job));
  }

  protected download(job: ExportJob): void {
    this.downloading.set(true);
    this.service
      .download(job.id)
      .pipe(finalize(() => this.downloading.set(false)))
      .subscribe({
        next: (file) => saveFile(file, `invoices-${job.year}.xlsx`),
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
