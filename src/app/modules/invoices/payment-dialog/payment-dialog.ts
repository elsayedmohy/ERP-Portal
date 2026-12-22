import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { TuiDialogContext } from '@taiga-ui/core';
import { injectContext } from '@taiga-ui/polymorpheus';
import { finalize } from 'rxjs';
import { PAYMENT_METHOD_LABELS, PaymentMethod } from '@shared/data/labels';
import { FieldError } from '@shared/forms/field-error';
import { applyServerErrors, clearServerErrors, requiredNumber } from '@shared/forms/form-utils';
import { todayDateOnly } from '@shared/utils/format';
import { UI } from '@shared/ui';
import { InvoiceService } from '../data/invoice.service';
import { InvoiceDetails } from '../data/models';

/** Records money received by hand. Closes with the updated invoice. */
@Component({
  selector: 'app-payment-dialog',
  imports: [...UI, FieldError],
  template: `
    <form tuiForm="m" [formGroup]="form" (ngSubmit)="submit()">
      @if (error()) {
        <div tuiNotification appearance="negative" size="m">{{ error() }}</div>
      }
      <p class="muted">Balance: {{ invoice.balance | money }}</p>

      <div class="field">
        <tui-textfield>
          <label tuiLabel>Amount</label>
          <input tuiInputNumber formControlName="amount" [min]="0" />
        </tui-textfield>
        <app-field-error [control]="form.controls.amount" />
      </div>

      <div class="field">
        <tui-textfield tuiChevron [stringify]="methodLabel">
          <label tuiLabel>Method</label>
          <input tuiSelect formControlName="method" />
          <tui-data-list *tuiDropdown>
            @for (method of methods; track method) {
              <button tuiOption type="button" [value]="method">{{ methodLabel(method) }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        <app-field-error [control]="form.controls.method" />
      </div>

      <div class="field">
        <tui-textfield>
          <label tuiLabel>Payment date</label>
          <input
            tuiInput
            type="date"
            formControlName="paymentDate"
            [attr.min]="invoice.invoiceDate"
            [attr.max]="today"
          />
        </tui-textfield>
        <app-field-error [control]="form.controls.paymentDate" />
      </div>

      <div class="field">
        <tui-textfield>
          <label tuiLabel>Reference (optional)</label>
          <input tuiInput formControlName="reference" maxlength="100" />
        </tui-textfield>
        <app-field-error [control]="form.controls.reference" />
      </div>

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
          {{ saving() ? 'Saving…' : 'Record payment' }}
        </button>
      </footer>
    </form>
  `,
})
export class PaymentDialog {
  private readonly service = inject(InvoiceService);
  protected readonly context = injectContext<TuiDialogContext<InvoiceDetails, InvoiceDetails>>();

  protected readonly invoice = this.context.data;
  protected readonly today = todayDateOnly();
  /** Online payments are recorded by the payment provider only. */
  protected readonly methods: PaymentMethod[] = ['Cash', 'CreditCard'];
  protected readonly methodLabel = (method: PaymentMethod): string => PAYMENT_METHOD_LABELS[method];
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = new FormGroup({
    amount: requiredNumber(
      this.invoice.balance,
      Validators.min(0.01),
      Validators.max(this.invoice.balance),
    ),
    method: new FormControl<PaymentMethod>('Cash', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    paymentDate: new FormControl(this.today, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    reference: new FormControl('', { nonNullable: true }),
  });

  protected submit(): void {
    if (this.saving()) return;
    clearServerErrors(this.form);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.service
      .recordPayment(this.invoice.id, { ...value, reference: value.reference.trim() || null })
      .pipe(finalize(() => this.saving.set(false)))
      .subscribe({
        next: (invoice) => this.context.completeWith(invoice),
        error: (e) => this.error.set(applyServerErrors(this.form, e)),
      });
  }
}
