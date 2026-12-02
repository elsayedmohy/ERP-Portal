import { Component, inject, signal } from '@angular/core';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import {
  GOVERNORATE_LABELS,
  Governorate,
  ORDER_STATUS_LABELS,
} from '@shared/data/labels';
import { Column } from '../../models';
import { AwaitingShipment } from '../data/models';
import { ShippingService } from '../data/shipping.service';

@Component({
  selector: 'app-awaiting-shipments',
  imports: [...UI, PageHeader, DataTable, EmptyState, ErrorState, TableSkeleton],
  template: `
    <div class="page">
      <app-page-header
        heading="Awaiting shipments"
        subtitle="Confirmed orders without a booked shipment"
        [breadcrumbs]="[{ label: 'Shipping' }, { label: 'Awaiting shipments' }]"
      >
        <a
          tuiButton
          appearance="secondary"
          size="m"
          iconStart="@tui.receipt"
          routerLink="/shipping/quotes"
          >Shipping quote</a
        >
      </app-page-header>

      @if (loading()) {
        <app-table-skeleton [columns]="columns" [rows]="10" />
      } @else if (error()) {
        <app-error-state [message]="error()!" (retry)="load()" />
      } @else if (shipments().length === 0) {
        <app-empty-state
          icon="@tui.package-check"
          heading="Nothing awaiting shipment"
          message="Confirmed or preparing orders without a shipment will appear here."
        />
      } @else {
        <app-data-table
          [columns]="columns"
          [rows]="shipments()"
          [actions]="[]"
          [page]="1"
          [pageSize]="shipments().length"
          [total]="shipments().length"
        />
      }
    </div>
  `,
})
export class AwaitingShipments {
  private readonly service = inject(ShippingService);

  protected readonly shipments = signal<AwaitingShipment[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly columns: Column<AwaitingShipment>[] = [
    { key: 'orderId', label: 'Order', type: 'mono' },
    { key: 'showroomName', label: 'Showroom', type: 'strong' },
    {
      key: 'status',
      label: 'Status',
      type: 'badge',
      value: (row) => ORDER_STATUS_LABELS[row.status],
    },
    { key: 'orderDate', label: 'Order date' },
    {
      key: 'shippingGovernorate',
      label: 'Governorate',
      value: (row) =>
        row.shippingGovernorate ? GOVERNORATE_LABELS[row.shippingGovernorate as Governorate] : '—',
    },
    { key: 'shippingAddress', label: 'Shipping address' },
  ];

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.service.awaitingShipments().subscribe({
      next: (shipments) => {
        this.shipments.set(shipments);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }
}
