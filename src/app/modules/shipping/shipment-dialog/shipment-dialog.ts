import { Component, computed, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { TuiDialogContext } from '@taiga-ui/core';
import { injectContext } from '@taiga-ui/polymorpheus';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { startWith } from 'rxjs';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { FieldError } from '@shared/forms/field-error';
import { GOVERNORATE_LABELS, Governorate } from '@shared/data/labels';
import { UI } from '@shared/ui';
import { BookShipmentRequest, Shipment, ShippingQuote, ShippingQuoteOption } from '../data/models';
import { ShippingService } from '../data/shipping.service';

export interface ShipmentDialogData {
  orderId: string;
  showroomName: string;
  governorate: Governorate;
}

type VehicleForm = FormGroup<{
  carrierId: FormControl<string>;
  plateNumber: FormControl<string>;
  driverPhone: FormControl<string>;
}>;

@Component({
  selector: 'app-shipment-dialog',
  imports: [...UI, FieldError],
  template: `
    <p class="summary">
      {{ context.data.showroomName }} · {{ governorateLabel(context.data.governorate) }}
    </p>

    @if (loading()) {
      <p class="muted">Loading carriers…</p>
    } @else if (quoteError()) {
      <div tuiNotification appearance="negative" size="m">{{ quoteError() }}</div>
    } @else if (available().length === 0) {
      <div tuiNotification appearance="negative" size="m">
        No carrier has a price for {{ governorateLabel(context.data.governorate) }}. Add a rate
        first.
      </div>
    } @else {
      <form [formGroup]="form" (ngSubmit)="submit()">
        @if (error()) {
          <div tuiNotification appearance="negative" size="m">{{ error() }}</div>
        }

        @for (vehicle of vehicles.controls; track vehicle; let i = $index) {
          <div class="vehicle" [formGroup]="vehicle">
            <div class="field">
              <tui-textfield tuiChevron [stringify]="carrierStringify">
                <label tuiLabel>Carrier</label>
                <input tuiSelect formControlName="carrierId" />
                <tui-data-list *tuiDropdown>
                  @for (option of available(); track option.carrierId) {
                    <button tuiOption type="button" [value]="option.carrierId">
                      {{ option.carrierName }} · {{ option.vehiclePrice | number: '1.2-2' }}
                    </button>
                  }
                </tui-data-list>
              </tui-textfield>
              <app-field-error [control]="vehicle.controls.carrierId" />
            </div>

            <div class="readout">
              <span>Vehicle price</span>
              <strong>{{
                vehiclePrice(vehicle.controls.carrierId.value) | number: '1.2-2'
              }}</strong>
            </div>

            <div class="field">
              <tui-textfield>
                <label tuiLabel>Plate number</label>
                <input tuiInput formControlName="plateNumber" maxlength="20" />
              </tui-textfield>
              <app-field-error [control]="vehicle.controls.plateNumber" />
            </div>

            <div class="field">
              <tui-textfield>
                <label tuiLabel>Driver phone</label>
                <input tuiInput formControlName="driverPhone" maxlength="20" />
              </tui-textfield>
              <app-field-error [control]="vehicle.controls.driverPhone" />
            </div>

            <button
              tuiIconButton
              appearance="flat-destructive"
              size="m"
              iconStart="@tui.trash-2"
              tuiHint="Remove vehicle"
              type="button"
              [disabled]="vehicles.length === 1"
              (click)="removeVehicle(i)"
            >
              Remove
            </button>
          </div>
        }

        <button
          tuiButton
          appearance="secondary"
          size="s"
          iconStart="@tui.plus"
          type="button"
          (click)="addVehicle()"
        >
          Add vehicle
        </button>

        <div class="total">
          <span class="muted">Shipment total</span>
          <strong>{{ total() | number: '1.2-2' }}</strong>
        </div>

        <div tuiNotification appearance="info" size="s">
          Prices are snapshotted when the shipment is booked.
        </div>

        <footer>
          <button tuiButton appearance="secondary" size="m" type="button" (click)="cancel()">
            Cancel
          </button>
          <button tuiButton size="m" type="submit" [disabled]="saving()">
            {{ saving() ? 'Booking…' : 'Book shipment' }}
          </button>
        </footer>
      </form>
    }
  `,
  styles: `
    .summary {
      margin: 0 0 1rem;
      color: var(--tui-text-secondary);
    }
    .vehicle {
      display: grid;
      grid-template-columns:
        minmax(0, 2fr) minmax(6rem, 1fr) minmax(6rem, 1fr)
        minmax(6rem, 1fr) auto;
      gap: 0.75rem;
      align-items: start;
      margin-bottom: 0.75rem;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .readout {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding-block: 0.6rem;
    }
    .readout span {
      color: var(--tui-text-secondary);
      font-size: 0.75rem;
    }
    .total {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-block: 1rem;
    }
    .muted {
      color: var(--tui-text-secondary);
    }
    footer {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1.5rem;
    }
  `,
})
export class ShipmentDialog {
  private readonly service = inject(ShippingService);
  protected readonly context = injectContext<TuiDialogContext<Shipment, ShipmentDialogData>>();

  protected readonly quote = signal<ShippingQuote | null>(null);
  protected readonly loading = signal(true);
  protected readonly quoteError = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly total = signal(0);
  protected readonly vehicles = new FormArray<VehicleForm>([]);
  protected readonly form = new FormGroup({ vehicles: this.vehicles });
  protected readonly available = computed(() =>
    (this.quote()?.options ?? []).filter(
      (option): option is ShippingQuoteOption & { vehiclePrice: number } =>
        option.available && option.vehiclePrice !== null,
    ),
  );

  constructor() {
    this.addVehicle();
    this.loadQuote();
    this.vehicles.valueChanges
      .pipe(startWith(this.vehicles.value))
      .subscribe(() => this.recalculate());
  }

  protected addVehicle(): void {
    const defaultCarrier = this.available()[0]?.carrierId ?? '';
    this.vehicles.push(this.vehicleGroup(defaultCarrier));
    this.recalculate();
  }

  protected removeVehicle(index: number): void {
    if (this.vehicles.length === 1) return;
    this.vehicles.removeAt(index);
    this.recalculate();
  }

  protected vehiclePrice(carrierId: string): number {
    return this.available().find((option) => option.carrierId === carrierId)?.vehiclePrice ?? 0;
  }

  protected submit(): void {
    if (this.saving()) return;
    this.error.set(null);

    if (this.vehicles.length === 0) {
      this.error.set('Add at least one vehicle.');
      return;
    }

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const vehicles = this.vehicles.getRawValue();
    if (vehicles.some((vehicle) => !vehicle.carrierId)) {
      this.vehicles.markAllAsTouched();
      this.error.set('Choose a carrier for every vehicle.');
      return;
    }

    const payload: BookShipmentRequest = {
      vehicles: vehicles.map((vehicle) => ({
        carrierId: vehicle.carrierId,
        plateNumber: vehicle.plateNumber.trim() || null,
        driverPhone: vehicle.driverPhone.trim() || null,
      })),
    };

    this.saving.set(true);
    this.service.bookShipment(this.context.data.orderId, payload).subscribe({
      next: (shipment) => {
        this.saving.set(false);
        this.context.completeWith(shipment);
      },
      error: (e) => {
        this.saving.set(false);
        this.error.set(toApiErrorResponse(e).message);
      },
    });
  }

  protected cancel(): void {
    this.context.$implicit.complete();
  }

  protected governorateLabel(governorate: Governorate): string {
    return GOVERNORATE_LABELS[governorate];
  }

  protected readonly carrierStringify: TuiStringHandler<string> = (carrierId) =>
    this.available().find((option) => option.carrierId === carrierId)?.carrierName ?? '';

  private loadQuote(): void {
    this.loading.set(true);
    this.quoteError.set(null);
    this.service.quote(this.context.data.governorate).subscribe({
      next: (quote) => {
        this.quote.set(quote);
        this.loading.set(false);
        const first = this.available()[0]?.carrierId ?? '';
        if (first) {
          for (const vehicle of this.vehicles.controls) {
            if (!vehicle.controls.carrierId.value) {
              vehicle.controls.carrierId.setValue(first);
            }
          }
        }
      },
      error: (e) => {
        this.quoteError.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  private vehicleGroup(carrierId: string): VehicleForm {
    return new FormGroup({
      carrierId: new FormControl(carrierId, {
        nonNullable: true,
        validators: [Validators.required],
      }),
      plateNumber: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(20)],
      }),
      driverPhone: new FormControl('', {
        nonNullable: true,
        validators: [Validators.maxLength(20)],
      }),
    });
  }

  private recalculate(): void {
    const total = this.vehicles.controls.reduce(
      (sum, vehicle) => sum + this.vehiclePrice(vehicle.controls.carrierId.value),
      0,
    );
    this.total.set(total);
  }
}
