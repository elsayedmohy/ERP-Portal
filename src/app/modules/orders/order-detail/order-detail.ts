import { Component, OnDestroy, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { PolymorpheusComponent } from '@taiga-ui/polymorpheus';
import { Observable, catchError, filter, finalize, forkJoin, map, of, switchMap } from 'rxjs';
import { PERMISSION } from '@core/auth/permissions';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { StatusBadge } from '@shared/components/status-badge/status-badge';
import {
  CHECKOUT_STATUS_LABELS,
  CheckoutStatus,
  GOVERNORATE_LABELS,
  Governorate,
  ORDER_STATUSES,
  ORDER_STATUS_LABELS,
  OrderStatus,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from '@shared/data/labels';
import { lookup } from '@shared/data/lookup';
import { UI } from '@shared/ui';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { Shipment } from '../../shipping/data/models';
import { ShippingService } from '../../shipping/data/shipping.service';
import { ShipmentDialog, ShipmentDialogData } from '../../shipping/shipment-dialog/shipment-dialog';
import {
  CheckoutDialog,
  CheckoutDialogData,
  CheckoutDialogResult,
} from '../checkout-dialog/checkout-dialog';
import { Checkout, OrderDetails, OrderStatusChange } from '../data/models';
import { OrdersService } from '../data/orders.service';
import { InvoiceService } from '../../invoices/data/invoice.service';
import { ReasonDialog, ReasonDialogData } from '../reason-dialog/reason-dialog';

@Component({
  selector: 'app-order-detail',
  imports: [...UI, PageHeader, StatusBadge, PageLoader, ErrorState],
  templateUrl: './order-detail.html',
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
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .total {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 1rem;
    }
    .muted {
      color: var(--tui-text-secondary);
    }
    .allowed {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
      align-items: center;
      margin-top: 0.5rem;
    }
  `,
})
export class OrderDetail implements OnDestroy {
  private readonly service = inject(OrdersService);
  private readonly shippingService = inject(ShippingService);
  private readonly invoiceService = inject(InvoiceService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  readonly id = input.required<string>();

  protected readonly order = signal<OrderDetails | null>(null);
  protected readonly history = signal<OrderStatusChange[]>([]);
  protected readonly shipment = signal<Shipment | null>(null);
  protected readonly checkout = signal<Checkout | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly allowedTransitions = signal<string[]>([]);
  protected readonly busy = signal(false);
  protected readonly checking = signal(false);
  protected readonly checkoutNow = signal(Date.now());
  protected readonly statuses = ORDER_STATUSES.filter((status) => status !== 'Cancelled');
  protected readonly canReadShowrooms = this.permissions.has(PERMISSION.showroomsRead);
  protected readonly canReadWarehouses = this.permissions.has(PERMISSION.warehousesRead);
  protected readonly warehouses = toSignal(
    this.canReadWarehouses
      ? this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
          map((r) => r.items),
          catchError(() => of([] as Warehouse[])),
        )
      : of([] as Warehouse[]),
    { initialValue: [] as Warehouse[] },
  );

  protected readonly canReadInvoices = this.permissions.has(PERMISSION.invoicesRead);
  protected readonly invoices = lookup(
    computed(() => (this.canReadInvoices ? [this.order()?.invoiceId] : [])),
    (id) => this.invoiceService.getById(id),
  );

  private loadedId: string | null = null;
  private checkoutTimer: ReturnType<typeof setInterval> | null = null;
  private pollingCheckout = false;
  private readonly onVisibilityChange = (): void => {
    if (document.visibilityState === 'visible') this.pollCheckout();
  };

  protected readonly heading = computed(() => {
    const order = this.order();
    return order ? `Order #${order.id.slice(0, 8)}` : 'Order';
  });

  protected readonly canEdit = computed(() => {
    const order = this.order();
    return !!order && order.status === 'Draft' && this.permissions.has(PERMISSION.ordersWrite);
  });
  protected readonly canSubmit = computed(() => {
    const order = this.order();
    return !!order && order.status === 'Draft' && this.permissions.has(PERMISSION.ordersCreate);
  });
  protected readonly canReview = computed(() => {
    const order = this.order();
    return (
      !!order &&
      order.status === 'PendingApproval' &&
      this.permissions.has(PERMISSION.ordersApproveDiscount)
    );
  });
  private readonly isCancellable = computed(() => {
    const order = this.order();
    return (
      !!order &&
      ['Draft', 'PendingApproval', 'Confirmed', 'Preparing'].includes(order.status) &&
      this.permissions.has(PERMISSION.ordersWrite)
    );
  });
  /** The invoice to credit in full before this paid order can be cancelled. The API checks it too. */
  protected readonly invoiceToCredit = computed(() => {
    const invoice = this.invoices().get(this.order()?.invoiceId ?? '');
    if (!invoice || !this.isCancellable()) return null;

    // Before tax, like the API: the tax is rounded on each credit note.
    const credited = invoice.creditNotes.reduce((sum, note) => sum + note.netAmount, 0);
    const left = invoice.subtotal - invoice.discountTotal - credited;
    return left >= 0.005 ? invoice : null;
  });
  protected readonly canCancel = computed(() => this.isCancellable() && !this.invoiceToCredit());
  protected readonly canBookShipment = computed(() => {
    const order = this.order();
    return (
      !!order &&
      ['Confirmed', 'Preparing'].includes(order.status) &&
      !this.shipment() &&
      !this.activeCheckout() &&
      this.permissions.has(PERMISSION.shipmentsBook)
    );
  });
  protected readonly activeCheckout = computed(() => this.checkout()?.status === 'AwaitingPayment');
  protected readonly canStartCheckout = computed(() => {
    const order = this.order();
    return (
      !!order &&
      !order.invoiceId &&
      ['Draft', 'Confirmed'].includes(order.status) &&
      !this.shipment() &&
      !this.activeCheckout() &&
      this.permissions.has(PERMISSION.ordersCheckout)
    );
  });
  protected readonly checkoutRemaining = computed(() => {
    const checkout = this.checkout();
    if (!checkout || checkout.status !== 'AwaitingPayment') return 0;
    const expiresAt = Date.parse(checkout.expiresAt);
    return Number.isNaN(expiresAt) ? 0 : Math.max(0, expiresAt - this.checkoutNow());
  });
  protected readonly checkoutRemainingLabel = computed(() => {
    const seconds = Math.ceil(this.checkoutRemaining() / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  });
  protected readonly checkoutExpired = computed(
    () => this.activeCheckout() && this.checkoutRemaining() <= 0,
  );
  protected readonly canMarkPreparing = computed(() => {
    const order = this.order();
    return (
      !!order && order.status === 'Confirmed' && this.permissions.has(PERMISSION.ordersUpdateStatus)
    );
  });
  protected readonly canMarkShipped = computed(() => {
    const order = this.order();
    return (
      !!order &&
      order.status === 'Preparing' &&
      this.shipment()?.status === 'Booked' &&
      this.permissions.has(PERMISSION.ordersUpdateStatus)
    );
  });
  protected readonly canMarkDelivered = computed(() => {
    const order = this.order();
    return (
      !!order && order.status === 'Shipped' && this.permissions.has(PERMISSION.ordersUpdateStatus)
    );
  });
  protected readonly canCreateInvoice = computed(() => {
    const order = this.order();
    return (
      !!order &&
      !order.invoiceId &&
      ['Shipped', 'Delivered'].includes(order.status) &&
      this.permissions.has(PERMISSION.invoicesWrite)
    );
  });
  protected readonly statusStep = computed(() => {
    const order = this.order();
    return order ? ORDER_STATUSES.indexOf(order.status) : 0;
  });

  constructor() {
    effect(() => {
      const id = this.id();
      if (!id || id === this.loadedId) return;
      this.loadedId = id;
      this.actionError.set(null);
      this.load();
    });
  }

  ngOnDestroy(): void {
    this.stopCheckoutTicker();
  }

  protected load(): void {
    const id = this.id();
    if (!id) return;

    this.stopCheckoutTicker();
    this.loading.set(true);
    this.error.set(null);

    this.service
      .getById(id)
      .pipe(
        switchMap((order) =>
          forkJoin({
            order: of(order),
            history: this.service
              .getHistory(id)
              .pipe(catchError(() => of([] as OrderStatusChange[]))),
            shipment: this.permissions.has(PERMISSION.shipmentsRead)
              ? this.shippingService.getShipment(id).pipe(catchError(() => of(null)))
              : of(null),
            checkout: this.service
              .getCheckout(id)
              .pipe(catchError(() => of<Checkout | null>(null))),
          }),
        ),
      )
      .subscribe({
        next: ({ order, history, shipment, checkout }) => {
          this.order.set(order);
          this.history.set(history);
          this.shipment.set(shipment);
          this.checkout.set(checkout);
          this.checkoutNow.set(Date.now());
          this.loading.set(false);
          this.startCheckoutTicker();
        },
        error: (e) => {
          this.error.set(toApiErrorResponse(e).message);
          this.loading.set(false);
        },
      });
  }

  protected submitOrder(): void {
    const order = this.order();
    if (!order) return;
    this.run(this.service.submit(order.id, order.version), 'Order submitted.');
  }

  protected approveOrder(): void {
    const order = this.order();
    if (!order) return;

    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Approve order',
        size: 's',
        data: {
          content: 'Approve this order, including any discount that needed review?',
          yes: 'Approve',
          no: 'Back',
        },
      })
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.run(this.service.approve(order.id, order.version), 'Order approved.');
      });
  }

  protected rejectOrder(): void {
    const order = this.order();
    if (!order) return;

    this.dialogs
      .open<string>(new PolymorpheusComponent(ReasonDialog), {
        label: 'Reject order',
        size: 's',
        data: {
          message: 'Rejecting this order cancels it and releases the reserved stock.',
          confirmLabel: 'Reject order',
        } satisfies ReasonDialogData,
      })
      .pipe(filter((reason): reason is string => typeof reason === 'string' && !!reason))
      .subscribe((reason) => {
        this.run(this.service.reject(order.id, order.version, reason), 'Order rejected.');
      });
  }

  protected createInvoice(): void {
    const order = this.order();
    if (!order) return;

    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Create invoice?',
        size: 's',
        data: {
          content: 'The invoice for this order and its shipping is issued right away.',
          yes: 'Create invoice',
          no: 'Back',
        },
      })
      .pipe(filter(Boolean))
      .subscribe(() => {
        this.run(this.invoiceService.createFromOrder(order.id), 'Invoice created.');
      });
  }

  protected cancelOrder(): void {
    const order = this.order();
    if (!order) return;

    this.dialogs
      .open<string>(new PolymorpheusComponent(ReasonDialog), {
        label: 'Cancel order',
        size: 's',
        data: {
          message:
            'Cancelling releases the reserved stock and cancels any booked shipment for this order.',
          confirmLabel: 'Cancel order',
        } satisfies ReasonDialogData,
      })
      .pipe(filter((reason): reason is string => typeof reason === 'string' && !!reason))
      .subscribe((reason) => {
        this.run(this.service.cancel(order.id, order.version, reason), 'Order cancelled.');
      });
  }

  protected advance(status: OrderStatus): void {
    const order = this.order();
    if (!order) return;

    this.run(
      this.service.updateStatus(order.id, order.version, { status }),
      `Order moved to ${this.statusLabel(status)}.`,
    );
  }

  protected bookShipment(): void {
    const order = this.order();
    if (!order || !order.shippingGovernorate) {
      this.actionError.set('Set the order shipping governorate before booking a shipment.');
      return;
    }

    this.dialogs
      .open<Shipment>(new PolymorpheusComponent(ShipmentDialog), {
        label: 'Book shipment',
        size: 'l',
        data: {
          orderId: order.id,
          showroomName: order.showroomName,
          governorate: order.shippingGovernorate,
        } satisfies ShipmentDialogData,
      })
      .pipe(filter((shipment): shipment is Shipment => !!shipment))
      .subscribe(() => {
        this.alert.success('Shipment booked.');
        this.load();
      });
  }

  protected startCheckout(): void {
    const order = this.order();
    if (!order) return;

    if (!order.shippingGovernorate) {
      this.actionError.set('Set the order shipping governorate before starting a checkout.');
      this.alert.error('Set the order shipping governorate before starting a checkout.');
      return;
    }

    this.dialogs
      .open<CheckoutDialogResult | undefined>(new PolymorpheusComponent(CheckoutDialog), {
        label: 'Checkout & pay',
        size: 'l',
        data: {
          orderId: order.id,
          orderVersion: order.version,
          showroomName: order.showroomName,
          governorate: order.shippingGovernorate,
        } satisfies CheckoutDialogData,
      })
      .pipe(finalize(() => this.load()))
      .subscribe((result) => {
        if (result?.outcome === 'AwaitingPayment') {
          this.alert.success('Checkout started. Complete the payment to confirm the order.');
        }
      });
  }

  protected checkCheckout(): void {
    this.pollCheckout(true);
  }

  protected checkoutStatusLabel(status: CheckoutStatus): string {
    return CHECKOUT_STATUS_LABELS[status];
  }

  protected statusLabel(status: OrderStatus): string {
    return ORDER_STATUS_LABELS[status];
  }

  protected labelFor(value: string): string {
    return ORDER_STATUS_LABELS[value as OrderStatus] ?? value;
  }

  protected paymentLabel(method: PaymentMethod): string {
    return PAYMENT_METHOD_LABELS[method];
  }

  protected governorateLabel(governorate: Governorate | null): string {
    return governorate ? GOVERNORATE_LABELS[governorate] : '—';
  }

  protected warehouseLabel(): string {
    const warehouse = this.warehouses().find((item) => item.id === this.order()?.warehouseId);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : '—';
  }

  protected lineTotal(quantity: number, unitPrice: number, discount: number): number {
    return quantity * unitPrice - discount;
  }

  private startCheckoutTicker(): void {
    this.stopCheckoutTicker();
    const checkout = this.checkout();
    if (!checkout || checkout.status !== 'AwaitingPayment') return;

    this.checkoutNow.set(Date.now());
    let ticks = 0;
    this.checkoutTimer = setInterval(() => {
      this.checkoutNow.set(Date.now());
      ticks += 1;
      if (ticks % 5 === 0) this.pollCheckout();
    }, 1000);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
  }

  private stopCheckoutTicker(): void {
    if (this.checkoutTimer !== null) {
      clearInterval(this.checkoutTimer);
      this.checkoutTimer = null;
    }
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
  }

  private pollCheckout(manual = false): void {
    const order = this.order();
    if (!order || this.pollingCheckout) return;

    this.pollingCheckout = true;
    if (manual) this.checking.set(true);

    this.service
      .getCheckout(order.id)
      .pipe(catchError(() => of<Checkout | null>(null)))
      .subscribe((checkout) => {
        this.pollingCheckout = false;
        this.checking.set(false);
        if (!checkout) return;

        const previous = this.checkout();
        this.checkout.set(checkout);

        if (checkout.status === previous?.status) return;

        if (checkout.status === 'Completed') {
          this.alert.success('Payment received. The order is confirmed.');
        } else if (checkout.status === 'Expired') {
          this.alert.error('The payment window ended and the order was cancelled.');
        }
        this.load();
      });
  }

  private run(request: Observable<unknown>, success: string): void {
    if (this.busy()) return;

    this.busy.set(true);
    this.actionError.set(null);
    this.allowedTransitions.set([]);

    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.alert.success(success);
        this.load();
      },
      error: (e) => this.onActionError(e),
    });
  }

  private onActionError(error: unknown): void {
    const api = toApiErrorResponse(error);
    this.busy.set(false);

    if (api.code === 'order_changed' || api.status === 428) {
      this.actionError.set(`${api.message} The latest version has been loaded.`);
      this.alert.error(api.message);
      this.load();
      return;
    }

    if (api.code === 'invalid_transition') {
      const allowed = api.extensions?.['allowedTransitions'];
      this.allowedTransitions.set(
        Array.isArray(allowed)
          ? allowed.filter((status): status is string => typeof status === 'string')
          : [],
      );
    }

    this.actionError.set(api.message);
    this.alert.error(api.message);
  }
}
