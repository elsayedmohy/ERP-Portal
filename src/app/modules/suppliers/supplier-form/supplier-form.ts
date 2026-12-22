import { Component, inject, input } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '@core/services/alert.service';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { FieldError } from '@shared/forms/field-error';
import { entityForm } from '@shared/forms/entity-form';
import { requiredText } from '@shared/forms/form-utils';
import { PAYMENT_TERMS, PAYMENT_TERMS_LABELS, PaymentTerms } from '@shared/data/labels';
import { UI } from '@shared/ui';
import { Supplier, SupplierRequest } from '../data/models';
import { SuppliersService } from '../data/suppliers.service';

@Component({
  selector: 'app-supplier-form',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError],
  template: `
    <div class="page">
      <app-page-header
        [heading]="state.isEdit() ? 'Edit supplier' : 'New supplier'"
        [breadcrumbs]="[
          { label: 'Purchasing' },
          { label: 'Suppliers', link: '/suppliers' },
          { label: state.isEdit() ? 'Edit' : 'New' },
        ]"
      />
      @if (state.loading()) {
        <page-loader />
      } @else if (state.loadError()) {
        <app-error-state [message]="state.loadError()!" />
      } @else {
        <form
          tuiCardLarge
          appearance="outline-grayscale"
          tuiForm="m"
          [formGroup]="form"
          (ngSubmit)="state.submit()"
        >
          @if (state.formError()) {
            <div tuiNotification appearance="negative" size="m">{{ state.formError() }}</div>
          }
          <div class="grid-2">
            <div class="field">
            <tui-textfield>
              <label tuiLabel>Supplier name</label>
              <input tuiInput formControlName="name" maxlength="200" placeholder="TechParts Inc" />
            </tui-textfield>
            <app-field-error [control]="form.controls.name" />
            </div>

            <div class="field">
            <tui-textfield>
              <label tuiLabel>Contact name</label>
              <input tuiInput formControlName="contactName" maxlength="200" placeholder="Mark Lee" />
            </tui-textfield>
            <app-field-error [control]="form.controls.contactName" />
            </div>
          </div>

          <div class="grid-2">
            <div class="field">
            <tui-textfield>
              <label tuiLabel>Email</label>
              <input tuiInput formControlName="email" type="email" maxlength="256" />
            </tui-textfield>
            <app-field-error [control]="form.controls.email" />
            </div>

            <div class="field">
            <tui-textfield>
              <label tuiLabel>Phone</label>
              <input tuiInput formControlName="phone" type="tel" maxlength="30" />
            </tui-textfield>
            <app-field-error [control]="form.controls.phone" />
            </div>
          </div>

          <div class="field">
          <tui-textfield tuiChevron [stringify]="termsStringify">
            <label tuiLabel>Payment terms</label>
            <input tuiSelect formControlName="paymentTerms" />
            <tui-data-list *tuiDropdown>
              @for (term of terms; track term) {
                <button tuiOption type="button" [value]="term">{{ termsStringify(term) }}</button>
              }
            </tui-data-list>
          </tui-textfield>
          <app-field-error [control]="form.controls.paymentTerms" />
          </div>

          <footer>
            <a tuiButton appearance="secondary" size="m" routerLink="/suppliers">Cancel</a>
            <button tuiButton size="m" type="submit" [disabled]="state.saving()">
              {{ state.saving() ? 'Saving…' : state.isEdit() ? 'Update' : 'Save' }}
            </button>
          </footer>
        </form>
      }
    </div>
  `,
})
export class SupplierForm {
  private readonly service = inject(SuppliersService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly terms = PAYMENT_TERMS;
  protected readonly form = new FormGroup({
    name: requiredText(200),
    contactName: requiredText(200),
    email: requiredText(256, Validators.email),
    phone: requiredText(30),
    paymentTerms: new FormControl<PaymentTerms | ''>('', { validators: [Validators.required] }),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (supplier: Supplier) => ({
      name: supplier.name,
      contactName: supplier.contactName,
      email: supplier.email,
      phone: supplier.phone,
      paymentTerms: supplier.paymentTerms,
    }),
    toPayload: (value): SupplierRequest => ({
      name: value.name.trim(),
      contactName: value.contactName.trim(),
      email: value.email.trim(),
      phone: value.phone.trim(),
      paymentTerms: value.paymentTerms as PaymentTerms,
    }),
    create: (payload) => this.service.create(payload),
    update: (id, payload) => this.service.update(id, payload),
    onSaved: () => {
      this.alert.success(this.state.isEdit() ? 'Supplier updated.' : 'Supplier created.');
      void this.router.navigate(['/suppliers']);
    },
  });

  protected readonly termsStringify = (term: PaymentTerms | ''): string =>
    term ? PAYMENT_TERMS_LABELS[term] : '';
}
