import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { FieldError } from '@shared/forms/field-error';
import {
  GOVERNORATES,
  GOVERNORATE_LABELS,
  Governorate,
} from '@shared/data/labels';
import { UI } from '@shared/ui';
import { Carrier, CarrierRate } from '../data/models';
import { CarriersService } from '../data/carriers.service';

@Component({
  selector: 'app-carrier-detail',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError],
  template: `
    <div class="page">
      <app-page-header
        [heading]="carrier()?.name ?? 'Carrier'"
        subtitle="Carrier details and shipping rates"
        [breadcrumbs]="[
          { label: 'Shipping' },
          { label: 'Carriers', link: '/carriers' },
          { label: carrier()?.name ?? '' },
        ]"
      >
        @if (carrier(); as c) {
          @if (canWrite() && !c.isCompanyFleet) {
            <a
              tuiButton
              appearance="secondary"
              size="m"
              iconStart="@tui.pencil"
              [routerLink]="['/carriers', c.id, 'edit']"
              >Edit</a
            >
          }
          <a
            tuiButton
            appearance="secondary"
            size="m"
            iconStart="@tui.receipt"
            routerLink="/shipping/quotes"
            >Shipping quote</a
          >
        }
      </app-page-header>

      @if (loading()) {
        <page-loader />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (carrier(); as c) {
        <div class="grid-3">
          <section tuiCardLarge appearance="outline-grayscale">
            <header tuiHeader="h5"><h3 tuiTitle>Carrier</h3></header>
            <dl class="dl">
              <dt>Type</dt>
              <dd>{{ c.isCompanyFleet ? 'Company fleet' : 'Partner' }}</dd>
              <dt>Phone</dt>
              <dd>{{ c.phone ?? '—' }}</dd>
              <dt>Active</dt>
              <dd>{{ c.isActive ? 'Yes' : 'No' }}</dd>
              <dt>Notes</dt>
              <dd>{{ c.notes ?? '—' }}</dd>
            </dl>
            @if (c.isCompanyFleet) {
              <div tuiNotification appearance="info" size="s">
                The company fleet is managed by the system. Only its rates can be changed.
              </div>
            }
          </section>

          <section tuiCardLarge appearance="outline-grayscale" class="span-2">
            <header tuiHeader="h5"><h3 tuiTitle>Rates by governorate</h3></header>

            @if (rates().length === 0) {
              <p class="muted">No rates set yet. Add a governorate rate below.</p>
            } @else {
              <table tuiTable size="m">
                <thead>
                  <tr>
                    <th tuiTh>Governorate</th>
                    <th tuiTh class="num">Vehicle price</th>
                    @if (canWrite()) {
                      <th tuiTh class="actions-col"><span class="sr-only">Actions</span></th>
                    }
                  </tr>
                </thead>
                <tbody tuiTbody>
                  @for (rate of rates(); track rate.governorate) {
                    <tr>
                      <td tuiTd>{{ governorateLabel(rate.governorate) }}</td>
                      <td tuiTd class="num">{{ rate.vehiclePrice | money }}</td>
                      @if (canWrite()) {
                        <td tuiTd class="actions-col">
                          <button
                            tuiIconButton
                            appearance="flat-destructive"
                            size="xs"
                            iconStart="@tui.trash-2"
                            tuiHint="Remove rate"
                            type="button"
                            (click)="removeRate(rate)"
                          >
                            Remove
                          </button>
                        </td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            }

            @if (canWrite()) {
              <form class="rate-form" [formGroup]="rateForm" (ngSubmit)="saveRate()">
                <header tuiHeader="h6"><h4 tuiTitle>Set a rate</h4></header>
                <div class="field">
                <tui-textfield tuiChevron [stringify]="governorateStringify">
                  <label tuiLabel>Governorate</label>
                  <input tuiSelect formControlName="governorate" />
                  <tui-data-list *tuiDropdown>
                    @for (governorate of governorates; track governorate) {
                      <button tuiOption type="button" [value]="governorate">
                        {{ governorateStringify(governorate) }}
                      </button>
                    }
                  </tui-data-list>
                </tui-textfield>
                <app-field-error [control]="rateForm.controls.governorate" />
                </div>

                <div class="field">
                <tui-textfield>
                  <label tuiLabel>Vehicle price</label>
                  <input tuiInputNumber formControlName="vehiclePrice" [min]="0.01" />
                </tui-textfield>
                <app-field-error [control]="rateForm.controls.vehiclePrice" />
                </div>

                <button tuiButton size="s" type="submit" [disabled]="savingRate()">
                  {{ savingRate() ? 'Saving…' : 'Save rate' }}
                </button>
              </form>
            }
          </section>
        </div>
      }
    </div>
  `,
  styles: `
    .dl {
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 0.5rem 1rem;
    }
    .dl dt {
      color: var(--tui-text-secondary);
    }
    .dl dd {
      margin: 0;
    }
    .rate-form {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
      gap: 0.75rem;
      align-items: start;
      margin-top: 1.25rem;
    }
    .rate-form header {
      grid-column: 1 / -1;
    }
    .muted {
      color: var(--tui-text-secondary);
    }
  `,
})
export class CarrierDetail {
  private readonly service = inject(CarriersService);
  private readonly permissions = inject(PermissionService);
  private readonly route = inject(ActivatedRoute);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  private readonly carrierId = this.route.snapshot.paramMap.get('id') ?? '';

  protected readonly carrier = signal<Carrier | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly savingRate = signal(false);
  protected readonly canWrite = computed(() => this.permissions.has('carriers.write'));
  protected readonly rates = computed(() =>
    [...(this.carrier()?.rates ?? [])].sort(
      (a, b) => GOVERNORATES.indexOf(a.governorate) - GOVERNORATES.indexOf(b.governorate),
    ),
  );
  protected readonly governorates = GOVERNORATES;

  protected readonly rateForm = new FormGroup({
    governorate: new FormControl<Governorate | ''>('', { validators: [Validators.required] }),
    vehiclePrice: new FormControl<number | null>(null, {
      validators: [Validators.required, Validators.min(0.01)],
    }),
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.getById(this.carrierId).subscribe({
      next: (carrier) => {
        this.carrier.set(carrier);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  protected saveRate(): void {
    if (this.savingRate()) return;
    if (this.rateForm.invalid) {
      this.rateForm.markAllAsTouched();
      return;
    }

    const { governorate, vehiclePrice } = this.rateForm.getRawValue();
    if (!governorate || vehiclePrice === null) return;

    this.savingRate.set(true);
    this.service.setRate(this.carrierId, governorate, { vehiclePrice }).subscribe({
      next: (carrier) => {
        this.carrier.set(carrier);
        this.rateForm.reset({ governorate: '', vehiclePrice: null });
        this.savingRate.set(false);
        this.alert.success('Rate saved.');
      },
      error: (e) => {
        this.savingRate.set(false);
        this.alert.error(toApiErrorResponse(e).message);
      },
    });
  }

  protected removeRate(rate: CarrierRate): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Remove rate?',
        size: 's',
        data: {
          content: `Remove the ${this.governorateLabel(rate.governorate)} rate for this carrier?`,
          yes: 'Remove',
          no: 'Cancel',
        },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.removeRate(this.carrierId, rate.governorate)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Rate removed.');
          this.load();
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }

  protected governorateLabel(governorate: Governorate): string {
    return GOVERNORATE_LABELS[governorate];
  }

  protected readonly governorateStringify: TuiStringHandler<Governorate | ''> = (governorate) =>
    governorate ? GOVERNORATE_LABELS[governorate] : '';
}
