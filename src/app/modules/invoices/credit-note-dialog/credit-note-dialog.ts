import { Component, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { TuiDialogContext } from '@taiga-ui/core';
import { injectContext } from '@taiga-ui/polymorpheus';
import { finalize } from 'rxjs';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { FieldError } from '@shared/forms/field-error';
import { applyServerErrors, clearServerErrors, requiredText } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';
import { InvoiceService } from '../data/invoice.service';
import { CreditNote, InvoiceDetails } from '../data/models';

/** Credits part or all of an issued invoice. Closes with the new credit note. */
@Component({
  selector: 'app-credit-note-dialog',
  imports: [...UI, FieldError],
  template: `
    <form tuiForm="m" [formGroup]="form" (ngSubmit)="submit()">
      @if (error()) {
        <div tuiNotification appearance="negative" size="m">{{ error() }}</div>
      }

      <div class="field">
        <tui-textfield>
          <label tuiLabel>Reason</label>
          <textarea tuiTextarea formControlName="reason" maxlength="500" [rows]="2"></textarea>
        </tui-textfield>
        <app-field-error [control]="form.controls.reason" />
      </div>

      <p class="muted">
        Enter the amount to credit before tax. The tax on it is credited too. Leave a line empty to
        skip it.
      </p>

      @for (line of invoice.lines; track line.id; let i = $index) {
        <div class="line">
          <span>
            {{ line.description }}<br />
            <small class="muted">Net {{ line.lineNet | money }}, tax {{ line.taxRate }}%</small>
          </span>
          <div class="field" [formGroup]="lines.at(i)">
            <tui-textfield>
              <label tuiLabel>Amount to credit</label>
              <input tuiInputNumber formControlName="netAmount" [min]="0" />
            </tui-textfield>
            <app-field-error [control]="lines.at(i).controls.netAmount" />
          </div>
        </div>
      }

      <footer>
        <button
          tuiButton
          appearance="secondary"
          size="m"
          type="button"
          [disabled]="saving()"
          (click)="context.$implicit.complete()"
        >
          Cancel
        </button>
        <button tuiButton size="m" type="submit" [disabled]="saving()">
          {{ saving() ? 'Issuing…' : 'Issue credit note' }}
        </button>
      </footer>
    </form>
  `,
  styles: `
    .line {
      display: grid;
      grid-template-columns: 1fr minmax(10rem, 1fr);
      gap: 1rem;
      align-items: start;
      margin-block-end: 0.75rem;
    }
  `,
})
export class CreditNoteDialog {
  private readonly service = inject(InvoiceService);
  protected readonly context = injectContext<TuiDialogContext<CreditNote, InvoiceDetails>>();

  protected readonly invoice = this.context.data;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly lines = new FormArray(
    this.invoice.lines.map(
      (line) =>
        new FormGroup({
          netAmount: new FormControl<number | null>(null, [
            Validators.min(0),
            Validators.max(line.lineNet),
          ]),
        }),
    ),
  );
  protected readonly form = new FormGroup({ reason: requiredText(500), lines: this.lines });

  protected submit(): void {
    if (this.saving()) return;
    clearServerErrors(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const credited = this.lines
      .getRawValue()
      .map(({ netAmount }, index) => ({ index, netAmount }))
      .filter((line): line is { index: number; netAmount: number } => !!line.netAmount);
    if (!credited.length) {
      this.error.set('Enter an amount for at least one line.');
      return;
    }

    this.saving.set(true);
    this.error.set(null);
    this.service
      .issueCreditNote(this.invoice.id, {
        reason: this.form.controls.reason.value.trim(),
        lines: credited.map(({ index, netAmount }) => ({
          invoiceLineId: this.invoice.lines[index].id,
          netAmount,
        })),
      })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (note) => this.context.completeWith(note),
        error: (e) => {
          // The API numbers the lines it received; skipped lines shift them.
          const api = toApiErrorResponse(e);
          const errors = api.errors?.map((error) => ({
            ...error,
            field: error.field?.replace(/\[(\d+)\]/, (_, i) => `[${credited[Number(i)]?.index}]`),
          }));
          this.error.set(applyServerErrors(this.form, { ...api, errors }));
        },
      });
  }
}
