import { Component, effect, inject, input, signal, untracked } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { Observable, catchError, map, of, startWith, tap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { RemoteSelect } from '@shared/components/remote-select/remote-select';
import { FieldError } from '@shared/forms/field-error';
import { applyServerErrors, clearServerErrors, minItems, requiredText } from '@shared/forms/form-utils';
import {
  GOVERNORATES,
  GOVERNORATE_LABELS,
  Governorate,
  PAYMENT_METHODS,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
} from '@shared/data/labels';
import { UI } from '@shared/ui';
import { PageQuery, PagedResult } from '../../models';
import { ProductOption } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { Showroom } from '../../showrooms/data/models';
import { ShowroomsService } from '../../showrooms/data/showrooms.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import {
  CreateOrderRequest,
  OrderDetails,
  OrderLineRequest,
  StockShortage,
  UpdateOrderRequest,
} from '../data/models';
import { OrdersService } from '../data/orders.service';

type LineForm = FormGroup<{
  productId: FormControl<string>;
  quantity: FormControl<number>;
  discount: FormControl<number>;
}>;

@Component({
  selector: 'app-order-form',
  imports: [...UI, RemoteSelect, PageHeader, PageLoader, ErrorState, FieldError],
  templateUrl: './order-form.html',
  styles: `
    .line-row {
      display: grid;
      grid-template-columns:
        minmax(0, 2fr) minmax(5rem, 0.8fr) minmax(6rem, 1fr) minmax(6rem, 1fr)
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
    .shortage {
      color: var(--tui-status-negative);
      font-size: 0.78rem;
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
  `,
})
export class OrderForm {
  private readonly service = inject(OrdersService);
  private readonly showroomsService = inject(ShowroomsService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly productsService = inject(ProductsService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly editing = signal(false);
  protected readonly loading = signal(!!this.id());
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly order = signal<OrderDetails | null>(null);
  protected readonly total = signal(0);
  protected readonly stockShortages = signal<StockShortage[]>([]);

  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly governorates = GOVERNORATES;

  protected readonly searchShowroom = (query: PageQuery) => this.showroomsService.list(query);
  protected readonly getShowroom = (id: string) => this.showroomsService.getById(id);
  protected readonly showroomLabel = (showroom: Showroom): string => showroom.name;
  /** Warehouse access is granted per user, so a new one starts without any. */
  protected readonly noWarehouse = signal(false);
  protected readonly warehouses = toSignal(
    this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      tap((items) => this.noWarehouse.set(items.length === 0)),
      catchError(() => of([] as Warehouse[])),
    ),
    { initialValue: [] as Warehouse[] },
  );
  /** Products picked so far, for their prices. */
  private readonly products = signal<ReadonlyMap<string, ProductOption>>(new Map());
  protected readonly searchProduct = (query: PageQuery): Observable<PagedResult<ProductOption>> =>
    this.productsService.list(query);
  protected readonly getProduct = (id: string): Observable<ProductOption> =>
    this.productsService.getById(id);
  protected readonly productLabel = (product: ProductOption): string => `${product.name} · ${product.sku}`;

  protected readonly form = new FormGroup({
    showroomId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    warehouseId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    paymentMethod: new FormControl<PaymentMethod>('Cash', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    shippingAddress: requiredText(500),
    shippingGovernorate: new FormControl<Governorate | null>(null, {
      validators: [Validators.required],
    }),
    notes: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(1000)],
    }),
    lines: new FormArray<LineForm>([], [minItems(1)]),
  });

  private currentId: string | null = null;
  private version = 0;

  constructor() {
    effect(() => {
      const id = this.id();
      if (id === this.currentId) return;
      this.currentId = id ?? null;

      // Untracked: resetting reads product prices, and a price must never reset the form again.
      untracked(() => (id ? this.load(id) : this.resetCreate()));
    });

    this.form.valueChanges.pipe(startWith(this.form.value)).subscribe(() => this.recalculate());
  }

  protected isEdit(): boolean {
    return this.editing();
  }

  protected get lines(): FormArray<LineForm> {
    return this.form.controls.lines;
  }

  protected onProduct(product: ProductOption): void {
    this.products.update((map) => new Map(map).set(product.id, product));
    this.recalculate();
  }

  protected addLine(): void {
    this.lines.push(this.lineGroup('', 1, 0));
    this.lines.markAsTouched();
    this.recalculate();
  }

  protected removeLine(index: number): void {
    this.lines.removeAt(index);
    this.lines.markAsTouched();
    this.recalculate();
  }

  protected submit(): void {
    if (this.saving()) return;
    clearServerErrors(this.form);

    this.stockShortages.set([]);
    this.formError.set(null);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      if (!this.isEdit() && this.lines.length === 0) {
        this.formError.set('Add at least one product line.');
      }
      return;
    }

    const value = this.form.getRawValue();

    if (this.isEdit()) {
      if (!this.currentId) return;

      this.saving.set(true);
      this.service
        .update(this.currentId, this.version, {
          paymentMethod: value.paymentMethod,
          shippingAddress: value.shippingAddress.trim(),
          shippingGovernorate: value.shippingGovernorate!,
          notes: value.notes.trim() || null,
        } satisfies UpdateOrderRequest)
        .subscribe({
          next: () => {
            this.saving.set(false);
            this.alert.success('Order updated.');
            void this.router.navigate(['/orders', this.currentId]);
          },
          error: (e) => this.onSaveError(e),
        });
      return;
    }

    const ids = value.lines.map((line) => line.productId);
    if (new Set(ids).size !== ids.length) {
      this.formError.set('Each product can appear only once in an order.');
      return;
    }

    for (const line of this.lines.controls) {
      const price = this.unitPrice(line.controls.productId.value);
      const gross = (line.controls.quantity.value || 0) * price;
      if (line.controls.discount.value > gross) {
        line.controls.discount.setErrors({
          ...line.controls.discount.errors,
          server: `Discount cannot exceed the line value (${gross.toFixed(2)}).`,
        });
        line.controls.discount.markAsTouched();
        return;
      }
    }

    const lines: OrderLineRequest[] = value.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      discount: line.discount,
    }));

    this.saving.set(true);
    this.service
      .create({
        showroomId: value.showroomId,
        warehouseId: value.warehouseId,
        paymentMethod: value.paymentMethod,
        shippingAddress: value.shippingAddress.trim(),
        shippingGovernorate: value.shippingGovernorate!,
        notes: value.notes.trim() || null,
        lines,
      } satisfies CreateOrderRequest)
      .subscribe({
        next: (created) => {
          this.saving.set(false);
          this.alert.success('Order created.');
          void this.router.navigate(['/orders', created.id]);
        },
        error: (e) => this.onSaveError(e),
      });
  }

  protected unitPrice(productId: string): number {
    return this.products().get(productId)?.unitPrice ?? 0;
  }

  protected lineTotal(line: LineForm): number {
    const quantity = line.controls.quantity.value || 0;
    const discount = line.controls.discount.value || 0;
    return quantity * this.unitPrice(line.controls.productId.value) - discount;
  }

  protected shortageFor(productId: string): StockShortage | null {
    return this.stockShortages().find((shortage) => shortage.productId === productId) ?? null;
  }

  private load(id: string): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.formError.set(null);

    this.service.getById(id).subscribe({
      next: (order) => {
        if (order.status !== 'Draft') {
          this.loadError.set('Only draft orders can be edited.');
          this.loading.set(false);
          return;
        }

        this.editing.set(true);
        this.order.set(order);
        this.version = order.version;
        this.form.patchValue({
          showroomId: order.showroomId,
          warehouseId: order.warehouseId,
          paymentMethod: order.paymentMethod,
          shippingAddress: order.shippingAddress,
          shippingGovernorate: order.shippingGovernorate,
          notes: order.notes ?? '',
        });
        this.form.controls.showroomId.disable();
        this.form.controls.warehouseId.disable();
        this.lines.clear();
        this.lines.clearValidators();
        this.lines.updateValueAndValidity();
        this.total.set(order.totalAmount);
        this.loading.set(false);
      },
      error: (e) => {
        this.loadError.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  private resetCreate(): void {
    this.editing.set(false);
    this.order.set(null);
    this.version = 0;
    this.form.reset({
      showroomId: '',
      warehouseId: '',
      paymentMethod: 'Cash',
      shippingAddress: '',
      shippingGovernorate: null,
      notes: '',
    });
    this.form.controls.showroomId.enable();
    this.form.controls.warehouseId.enable();
    this.lines.clear();
    this.lines.setValidators([minItems(1)]);
    this.lines.updateValueAndValidity();
    this.addLine();
    this.total.set(0);
    this.stockShortages.set([]);
    this.loadError.set(null);
    this.loading.set(false);
  }

  private onSaveError(error: unknown): void {
    this.saving.set(false);
    const api = toApiErrorResponse(error);
    const mapped = applyServerErrors(this.form, error);
    const shortages = readStockShortages(api.extensions?.['lines']);
    this.stockShortages.set(shortages);
    this.formError.set(mapped ?? api.message);
  }

  private lineGroup(productId: string, quantity: number, discount: number): LineForm {
    return new FormGroup({
      productId: new FormControl(productId, {
        nonNullable: true,
        validators: [Validators.required],
      }),
      quantity: new FormControl(quantity, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(1), Validators.max(1_000_000)],
      }),
      discount: new FormControl(discount, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(0)],
      }),
    });
  }

  private recalculate(): void {
    const total = this.lines.controls.reduce((sum, line) => sum + this.lineTotal(line), 0);
    this.total.set(total);
  }

  protected readonly warehouseStringify: TuiStringHandler<string> = (id) => {
    const warehouse = this.warehouses().find((item) => item.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : '';
  };

  protected readonly paymentStringify: TuiStringHandler<PaymentMethod> = (method) =>
    PAYMENT_METHOD_LABELS[method];

  protected readonly governorateStringify: TuiStringHandler<Governorate> = (governorate) =>
    GOVERNORATE_LABELS[governorate];
}

function readStockShortages(value: unknown): StockShortage[] {
  if (!Array.isArray(value)) return [];

  const shortages: StockShortage[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const productId = record['productId'];
    const productName = record['productName'];
    const requested = record['requested'];
    const available = record['available'];
    if (typeof productId !== 'string' || typeof productName !== 'string') continue;
    shortages.push({
      productId,
      productName,
      requested: typeof requested === 'number' ? requested : 0,
      available: typeof available === 'number' ? available : 0,
    });
  }
  return shortages;
}
