import { Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import {
  GOVERNORATES,
  GOVERNORATE_LABELS,
  Governorate,
} from '@shared/data/labels';
import { UI } from '@shared/ui';
import { ShippingQuote } from '../data/models';
import { ShippingService } from '../data/shipping.service';

@Component({
  selector: 'app-shipping-quote',
  imports: [...UI, PageHeader, ErrorState, StatusBadge],
  template: `
    <div class="page">
      <app-page-header
        heading="Shipping quote"
        subtitle="Compare vehicle prices for a governorate"
        [breadcrumbs]="[{ label: 'Shipping' }, { label: 'Quote' }]"
      >
        <a
          tuiButton
          appearance="secondary"
          size="m"
          iconStart="@tui.truck"
          routerLink="/carriers"
          >Carriers</a
        >
      </app-page-header>

      <div class="filters">
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="governorateStringify">
          <label tuiLabel>Governorate</label>
          <input tuiSelect [formControl]="governorateControl" />
          <tui-data-list *tuiDropdown>
            @for (governorate of governorates; track governorate) {
              <button tuiOption type="button" [value]="governorate">
                {{ governorateStringify(governorate) }}
              </button>
            }
          </tui-data-list>
        </tui-textfield>
      </div>

      @if (loading()) {
        <div tuiCardLarge appearance="outline-grayscale">
          <span class="muted">Loading quote…</span>
        </div>
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (quote(); as quote) {
        @if (quote.options.length === 0) {
          <div tuiCardLarge appearance="outline-grayscale">
            <p class="muted">No active carriers are available. Add a carrier first.</p>
          </div>
        } @else {
          @if (cheapest(); as cheapest) {
            <div tuiNotification appearance="info" size="m">
              Cheapest for {{ governorateLabel(quote.governorate) }}:
              <strong>{{ cheapest.carrierName }}</strong>
              at {{ cheapest.vehiclePrice | number: '1.2-2' }} per vehicle.
            </div>
          }

          <div tuiCardLarge appearance="outline-grayscale">
            <table tuiTable size="m">
              <thead>
                <tr>
                  <th tuiTh>Carrier</th>
                  <th tuiTh>Type</th>
                  <th tuiTh>Availability</th>
                  <th tuiTh class="num">Vehicle price</th>
                </tr>
              </thead>
              <tbody tuiTbody>
                @for (option of quote.options; track option.carrierId) {
                  <tr>
                    <td tuiTd>
                      <strong>{{ option.carrierName }}</strong>
                      @if (option.carrierId === quote.cheapestCarrierId) {
                        <span tuiBadge appearance="positive" size="s">Cheapest</span>
                      }
                    </td>
                    <td tuiTd>{{ option.isCompanyFleet ? 'Company fleet' : 'Partner' }}</td>
                    <td tuiTd>
                      @if (option.available) {
                        <app-status-badge status="Available" size="s" />
                      } @else {
                        <app-status-badge status="Unavailable" size="s" />
                        <span class="reason">{{ option.unavailableReason }}</span>
                      }
                    </td>
                    <td tuiTd class="num">
                      @if (option.available && option.vehiclePrice !== null) {
                        {{ option.vehiclePrice | number: '1.2-2' }}
                      } @else {
                        —
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    </div>
  `,
  styles: `
    .filters {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
      align-items: center;
      margin-bottom: 1rem;
    }
    .filters > * {
      flex: 0 1 16rem;
    }
    .reason {
      margin-inline-start: 0.5rem;
      color: var(--tui-text-secondary);
      font-size: 0.8rem;
    }
    .muted {
      color: var(--tui-text-secondary);
    }
  `,
})
export class ShippingQuotePage {
  private readonly service = inject(ShippingService);

  protected readonly governorates = GOVERNORATES;
  protected readonly quote = signal<ShippingQuote | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly governorateControl = new FormControl<Governorate>('Cairo', {
    nonNullable: true,
  });
  protected readonly cheapest = computed(() => {
    const quote = this.quote();
    return quote?.options.find((option) => option.carrierId === quote.cheapestCarrierId) ?? null;
  });

  constructor() {
    this.governorateControl.valueChanges.subscribe(() => this.load());
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.quote(this.governorateControl.value).subscribe({
      next: (quote) => {
        this.quote.set(quote);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  protected governorateLabel(governorate: Governorate): string {
    return GOVERNORATE_LABELS[governorate];
  }

  protected readonly governorateStringify: TuiStringHandler<Governorate> = (governorate) =>
    GOVERNORATE_LABELS[governorate];
}
