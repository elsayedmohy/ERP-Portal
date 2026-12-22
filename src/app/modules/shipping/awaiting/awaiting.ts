import { Component, computed, inject, signal } from '@angular/core';
import { TuiDialogService } from '@taiga-ui/core';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { AlertService } from '@core/services/alert.service';
import { DataTable } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { GOVERNORATE_LABELS, Governorate, ORDER_STATUS_LABELS } from '@shared/data/labels';
import { Column, PageQuery } from '../../models';
import { AwaitingShipment, Shipment } from '../data/models';
import { ShippingService } from '../data/shipping.service';
import { ShipmentDialog, ShipmentDialogData } from '../shipment-dialog/shipment-dialog';

@Component({
  selector: 'app-awaiting-shipments',
  imports: [...UI, PageHeader, FilterBar, DataTable, EmptyState, ErrorState, TableSkeleton],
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

      <app-filter-bar
        placeholder="Search by showroom"
        [value]="query().search ?? ''"
        (search)="onSearch($event)"
      />

      @let s = awaiting;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (s.error()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.package-check"
            heading="Nothing awaiting shipment"
            message="Confirmed or preparing orders without a shipment will appear here."
          />
        } @else {
          <app-data-table
            [class.refreshing]="s.loading()"
            [columns]="columns"
            [rows]="shipments()"
            [actions]="[]"
            [customActions]="rowActions"
            (customAction)="book($event.id)"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            (pageChange)="onPage($event)"
          />
        }
      }
    </div>
  `,
})
export class AwaitingShipments {
  private readonly service = inject(ShippingService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  protected readonly query = signal<PageQuery>({ page: 1, pageSize: 20 });
  protected readonly awaiting = listState(this.query, (q) => this.service.awaitingShipments(q));

  protected readonly rowActions = [
    {
      id: 'book',
      icon: '@tui.truck',
      label: 'Book shipment',
      visible: (row: AwaitingShipment) => !!row.shippingGovernorate,
    },
  ];
  /** The table identifies rows by `id`. */
  protected readonly shipments = computed(() =>
    (this.awaiting.data()?.items ?? []).map((item) => ({ ...item, id: item.orderId })),
  );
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

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected book(orderId: string): void {
    const order = this.shipments().find((item) => item.orderId === orderId);
    if (!order?.shippingGovernorate) return;

    this.dialogs
      .open<Shipment>(new PolymorpheusComponent(ShipmentDialog), {
        label: 'Book shipment',
        size: 'l',
        data: {
          orderId,
          showroomName: order.showroomName,
          governorate: order.shippingGovernorate,
        } satisfies ShipmentDialogData,
      })
      .subscribe((shipment) => {
        this.alert.success(`Shipment ${shipment.trackingNumber} booked.`);
        this.awaiting.reload();
      });
  }
}
