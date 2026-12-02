import { Component, inject, signal } from '@angular/core';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Carrier } from '../data/models';
import { CarriersService } from '../data/carriers.service';

@Component({
  selector: 'app-carriers-list',
  imports: [...UI, PageHeader, DataTable, EmptyState, ErrorState, TableSkeleton, HasPermissionDirective],
  template: `
    <div class="page">
      <app-page-header
        heading="Carriers"
        subtitle="Shipping partners and their rates"
        [breadcrumbs]="[{ label: 'Shipping' }, { label: 'Carriers' }]"
      >
        <a
          *hasPermission="'carriers.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          routerLink="new"
          >New carrier</a
        >
      </app-page-header>

      <div class="filters">
        <tui-textfield tuiTextfieldSize="m" class="switch-field">
          <label tuiLabel>Include inactive carriers</label>
          <input
            tuiSwitch
            type="checkbox"
            [ngModel]="includeInactive()"
            (ngModelChange)="setIncludeInactive($event)"
          />
        </tui-textfield>
      </div>

      @if (loading()) {
        <app-table-skeleton [columns]="columns" [rows]="10" />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (carriers().length === 0) {
        <app-empty-state
          icon="@tui.truck"
          heading="No carriers yet"
          message="Add a carrier and set its rates per governorate."
        >
          <a
            *hasPermission="'carriers.write'"
            tuiButton
            size="s"
            iconStart="@tui.plus"
            routerLink="new"
            >New carrier</a
          >
        </app-empty-state>
      } @else {
        <app-data-table
          [columns]="columns"
          [rows]="carriers()"
          [actions]="['view']"
          [page]="1"
          [pageSize]="carriers().length"
          [total]="carriers().length"
          baseRoute="/carriers"
        />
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
    .switch-field {
      flex: 0 1 18rem;
    }
  `,
})
export class CarriersList {
  private readonly service = inject(CarriersService);

  protected readonly carriers = signal<Carrier[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly includeInactive = signal(false);
  protected readonly columns: Column<Carrier>[] = [
    { key: 'name', label: 'Carrier', type: 'strong' },
    {
      key: 'phone',
      label: 'Phone',
      type: 'mono',
      value: (row) => row.phone ?? '—',
    },
    {
      key: 'isCompanyFleet',
      label: 'Type',
      type: 'badge',
      value: (row) => (row.isCompanyFleet ? 'Company fleet' : 'Partner'),
    },
    { key: 'isActive', label: 'Active', type: 'bool' },
    {
      key: 'rates',
      label: 'Rates',
      type: 'number',
      value: (row) => row.rates.length,
    },
  ];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.list(this.includeInactive()).subscribe({
      next: (carriers) => {
        this.carriers.set(carriers);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  protected setIncludeInactive(value: boolean): void {
    this.includeInactive.set(value);
    this.load();
  }
}
