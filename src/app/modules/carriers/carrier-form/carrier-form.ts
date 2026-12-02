import { Component, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { FieldError } from '@shared/forms/field-error';
import { entityForm } from '@shared/forms/entity-form';
import { notBlank, requiredText } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';
import { Carrier, CreateCarrierRequest, UpdateCarrierRequest } from '../data/models';
import { CarriersService } from '../data/carriers.service';

@Component({
  selector: 'app-carrier-form',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError],
  template: `
    <div class="page">
      <app-page-header
        [heading]="state.isEdit() ? 'Edit carrier' : 'New carrier'"
        [breadcrumbs]="[
          { label: 'Shipping' },
          { label: 'Carriers', link: '/carriers' },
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
          @if (isCompanyFleet()) {
            <div tuiNotification appearance="info" size="m">
              The company fleet carrier is managed by the system. Its details cannot be changed.
            </div>
          }

          <tui-textfield>
            <label tuiLabel>Carrier name</label>
            <input tuiInput formControlName="name" maxlength="100" placeholder="Nile Logistics" />
          </tui-textfield>
          <app-field-error [control]="form.controls.name" />

          <tui-textfield>
            <label tuiLabel>Phone</label>
            <input tuiInput formControlName="phone" type="tel" maxlength="20" placeholder="01000000000" />
          </tui-textfield>
          <app-field-error [control]="form.controls.phone" />

          <tui-textfield>
            <label tuiLabel>Notes</label>
            <input tuiInput formControlName="notes" maxlength="500" />
          </tui-textfield>
          <app-field-error [control]="form.controls.notes" />

          @if (state.isEdit()) {
            <tui-textfield tuiTextfieldSize="m">
              <label tuiLabel>Active</label>
              <input tuiSwitch type="checkbox" formControlName="isActive" />
            </tui-textfield>
          }

          <footer>
            <a tuiButton appearance="secondary" size="m" routerLink="/carriers">Cancel</a>
            @if (!isCompanyFleet()) {
              <button tuiButton size="m" type="submit" [disabled]="state.saving()">
                {{ state.saving() ? 'Saving…' : state.isEdit() ? 'Update' : 'Save' }}
              </button>
            }
          </footer>
        </form>
      }
    </div>
  `,
})
export class CarrierForm {
  private readonly service = inject(CarriersService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly companyFleet = signal(false);

  protected readonly form = new FormGroup({
    name: requiredText(100),
    phone: requiredText(20),
    notes: new FormControl<string>('', { nonNullable: true, validators: [Validators.maxLength(500)] }),
    isActive: new FormControl(true, { nonNullable: true }),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) =>
      this.service.getById(id).pipe(
        tap((carrier) => {
          this.companyFleet.set(carrier.isCompanyFleet);
          if (carrier.isCompanyFleet) this.form.disable();
        }),
      ),
    toFormValue: (carrier: Carrier) => ({
      name: carrier.name,
      phone: carrier.phone ?? '',
      notes: carrier.notes ?? '',
      isActive: carrier.isActive,
    }),
    toPayload: (value) => {
      const name = value.name.trim();
      const phone = value.phone.trim();
      if (this.id()) {
        return {
          name,
          phone: phone || null,
          isActive: value.isActive,
          notes: value.notes.trim() || null,
        } satisfies UpdateCarrierRequest;
      }
      return {
        name,
        phone,
        notes: value.notes.trim() || null,
      } satisfies CreateCarrierRequest;
    },
    create: (payload) => this.service.create(payload as CreateCarrierRequest),
    update: (id, payload) => this.service.update(id, payload as UpdateCarrierRequest),
    onSaved: (saved) => {
      this.alert.success(this.state.isEdit() ? 'Carrier updated.' : 'Carrier created.');
      void this.router.navigate(['/carriers', saved.id]);
    },
  });

  protected isCompanyFleet(): boolean {
    return this.companyFleet();
  }
}
