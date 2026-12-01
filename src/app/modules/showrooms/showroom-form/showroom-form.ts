import { Component, computed, inject, input } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '@core/services/alert.service';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { FieldError } from '@shared/forms/field-error';
import { entityForm } from '@shared/forms/entity-form';
import { requiredText } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';
import { Showroom, ShowroomRequest } from '../data/models';
import { ShowroomsService } from '../data/showrooms.service';

@Component({
  selector: 'app-showroom-form',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError],
  templateUrl: './showroom-form.html',
  styles: `
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .field_wide {
      grid-column: 1 / -1;
    }
  `,
})
export class ShowroomForm {
  private readonly service = inject(ShowroomsService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly fields: {
    key: keyof ShowroomRequest;
    label: string;
    placeholder: string;
    type?: string;
    max: number;
    wide?: boolean;
  }[] = [
    { key: 'name', label: 'Name', placeholder: 'Acme Showroom', max: 200 },
    {
      key: 'email',
      label: 'Email (optional)',
      placeholder: 'info@acme.com',
      type: 'email',
      max: 256,
    },
    { key: 'phoneNumber', label: 'Phone', placeholder: '01012345678', type: 'tel', max: 20 },
    { key: 'taxId', label: 'Tax ID', placeholder: '123-456-789', max: 50 },
    { key: 'address', label: 'Address', placeholder: '12 Tahrir St', max: 300, wide: true },
    { key: 'city', label: 'City', placeholder: 'Cairo', max: 100 },
    { key: 'country', label: 'Country', placeholder: 'Egypt', max: 100 },
  ];

  protected readonly form = new FormGroup({
    name: requiredText(200),
    email: new FormControl<string | null>(null, { validators: [Validators.email] }),
    phoneNumber: requiredText(20, Validators.pattern(/^\+?[0-9\s-]{7,20}$/)),
    taxId: requiredText(50),
    address: requiredText(300),
    city: requiredText(100),
    country: requiredText(100),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (showroom: Showroom) => ({
      name: showroom.name,
      email: showroom.email,
      phoneNumber: showroom.phoneNumber,
      taxId: showroom.taxId,
      address: showroom.address,
      city: showroom.city,
      country: showroom.country,
    }),
    toPayload: (value): ShowroomRequest => ({
      name: value.name.trim(),
      email: value.email?.trim() || null,
      phoneNumber: value.phoneNumber.trim(),
      taxId: value.taxId.trim(),
      address: value.address.trim(),
      city: value.city.trim(),
      country: value.country.trim(),
    }),
    create: (payload) => this.service.create(payload),
    update: (id, payload) => this.service.update(id, payload),
    onSaved: (saved, { id, created }) => {
      this.alert.success(created ? 'Showroom created.' : 'Showroom updated.');
      void this.router.navigate(['/showrooms', id ?? saved.id]);
    },
  });
}
