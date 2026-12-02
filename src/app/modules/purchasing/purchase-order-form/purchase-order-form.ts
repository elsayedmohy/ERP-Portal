import { Component, effect, inject, input, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of, startWith } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { FieldError } from '@shared/forms/field-error';
import { applyServerErrors, minItems } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';
import { Product } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { Supplier } from '../../suppliers/data/models';
import { SuppliersService } from '../../suppliers/data/suppliers.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import {
  CreatePurchaseOrderRequest,
  PurchaseLineRequest,
  PurchaseOrderDetails,
  UpdatePurchaseOrderRequest,
} from '../data/models';
import { PurchaseOrdersService } from '../data/purchase-orders.service';

type LineForm = FormGroup<{
  productId: FormControl<string>;
  quantity: FormControl<number>;
  unitCost: FormControl<number>;
}>;

@Component({
  selector: 'app-purchase-order-form',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError],
  template: `
    <div class="page">
      <app-page-header
        [heading]="isEdit() ? 'Edit purchase order' : 'New purchase order'"
        [breadcrumbs]="[
          { label: 'Purchasing' },
          { label: 'Purchase orders', link: '/purchasing' },
          { label: isEdit() ? 'Edit' : 'New' },
        ]"
      />
      @if (loading()) {
        <page-loader />
      } @else if (loadError()) {
        <app-error-state [message]="loadError()!" />
      } @else {
        <form
          tuiCardLarge
          appearance="outline-grayscale"
          tuiForm="m"
          [formGroup]="form"
          (ngSubmit)="submit()"
        >
          @if (formError()) {
            <div tuiNotification appearance="negative" size="m">{{ formError() }}</div>
          }
          <div class="grid-2">
            <tui-textfield tuiChevron [stringify]="supplierStringify">
              <label tuiLabel>Supplier</label>
              <input tuiSelect formControlName="supplierId" />
              <tui-data-list *tuiDropdown>
                @for (supplier of suppliers(); track supplier.id) {
                  <button tuiOption type="button" [value]="supplier.id">{{ supplier.name }}</button>
                }
              </tui-data-list>
            </tui-textfield>
            <app-field-error [control]="form.controls.supplierId" />

            <tui-textfield tuiChevron [stringify]="warehouseStringify">
              <label tuiLabel>Warehouse</label>
              <input tuiSelect formControlName="warehouseId" />
              <tui-data-list *tuiDropdown>
                @for (warehouse of warehouses(); track warehouse.id) {
                  <button tuiOption type="button" [value]="warehouse.id">{{ warehouse.code }} · {{ warehouse.name }}</button>
                }
              </tui-data-list>
            </tui-textfield>
            <app-field-error [control]="form.controls.warehouseId" />
          </div>

          <div class="grid-2">
            <tui-textfield>
              <label tuiLabel>Order date</label>
              <input tuiInputDate formControlName="orderDate" />
              <tui-calendar *tuiDropdown />
            </tui-textfield>
            <app-field-error [control]="form.controls.orderDate" />

            <tui-textfield>
              <label tuiLabel>Expected delivery</label>
              <input tuiInputDate formControlName="expectedDelivery" />
              <tui-calendar *tuiDropdown />
            </tui-textfield>
            <app-field-error [control]="form.controls.expectedDelivery" />
          </div>

          <header tuiHeader="h5"><h3 tuiTitle>Line items</h3></header>
          @if (form.controls.lines.touched && form.controls.lines.invalid) {
            <div tuiNotification appearance="negative" size="s">Add at least one product line.</div>
          }
          <div formArrayName="lines">
            @for (line of lines.controls; track $index; let i = $index) {
              <div class="line-row" [formGroupName]="i">
                <div class="field">
                  <tui-textfield tuiChevron [stringify]="productStringify">
                    <label tuiLabel>Product</label>
                    <input tuiSelect formControlName="productId" />
                    <tui-data-list *tuiDropdown>
                      @for (product of products(); track product.id) {
                        <button tuiOption type="button" [value]="product.id">{{ product.name }} · {{ product.sku }}</button>
                      }
                    </tui-data-list>
                  </tui-textfield>
                  <app-field-error [control]="line.controls.productId" />
                </div>

                <div class="field">
                  <tui-textfield>
                    <label tuiLabel>Quantity</label>
                    <input tuiInputNumber formControlName="quantity" [min]="1" />
                  </tui-textfield>
                  <app-field-error [control]="line.controls.quantity" />
                </div>

                <div class="field">
                  <tui-textfield>
                    <label tuiLabel>Unit cost</label>
                    <input tuiInputNumber formControlName="unitCost" [min]="0" />
                  </tui-textfield>
                  <app-field-error [control]="line.controls.unitCost" />
                </div>

                <button
                  tuiIconButton
                  appearance="flat-destructive"
                  size="m"
                  iconStart="@tui.trash-2"
                  tuiHint="Remove line"
                  type="button"
                  (click)="removeLine(i)"
                >Remove</button>
              </div>
            }
          </div>

          <button tuiButton appearance="secondary" size="s" iconStart="@tui.plus" type="button" (click)="addLine()">
            Add product
          </button>

          <div tuiNotification appearance="info" size="s">
            Total: {{ total() | number: '1.2-2' }}
          </div>

          <footer>
            <a tuiButton appearance="secondary" size="m" routerLink="/purchasing">Cancel</a>
            <button tuiButton size="m" type="submit" [disabled]="saving()">
              {{ saving() ? 'Saving…' : isEdit() ? 'Update order' : 'Create order' }}
            </button>
          </footer>
        </form>
      }
    </div>
  `,
  styles: `
    .line-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(7rem, 1fr) minmax(7rem, 1fr) auto;
      gap: 0.75rem;
      align-items: start;
      margin-bottom: 0.75rem;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
  `,
})
export class PurchaseOrderForm {
  private readonly service = inject(PurchaseOrdersService);
  private readonly suppliersService = inject(SuppliersService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly productsService = inject(ProductsService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly loading = signal(!!this.id());
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly formError = signal<string | null>(null);
  protected readonly order = signal<PurchaseOrderDetails | null>(null);
  protected readonly total = signal(0);

  protected readonly suppliers = toSignal(
    this.suppliersService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Supplier[])),
    ),
    { initialValue: [] as Supplier[] },
  );
  protected readonly warehouses = toSignal(
    this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Warehouse[])),
    ),
    { initialValue: [] as Warehouse[] },
  );
  protected readonly products = toSignal(
    this.productsService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Product[])),
    ),
    { initialValue: [] as Product[] },
  );

  protected readonly form = new FormGroup({
    supplierId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    warehouseId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    orderDate: new FormControl<string | null>(null),
    expectedDelivery: new FormControl<string | null>(null, { validators: [Validators.required] }),
    lines: new FormArray<LineForm>([], [minItems(1)]),
  });

  private currentId: string | null = null;

  constructor() {
    effect(() => {
      const id = this.id();
      if (id === this.currentId) return;
      this.currentId = id ?? null;

      if (id) this.load(id);
      else this.resetCreate();
    });

    this.form.valueChanges
      .pipe(startWith(this.form.value))
      .subscribe(() => this.recalculate());
  }

  protected isEdit(): boolean {
    return !!this.currentId;
  }

  protected get lines(): FormArray<LineForm> {
    return this.form.controls.lines;
  }

  protected addLine(): void {
    this.lines.push(this.lineGroup('', 1, 0));
  }

  protected removeLine(index: number): void {
    this.lines.removeAt(index);
    this.lines.markAsTouched();
    this.recalculate();
  }

  protected submit(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const ids = value.lines.map((line) => line.productId);
    if (new Set(ids).size !== ids.length) {
      this.formError.set('Each product can appear only once in a purchase order.');
      return;
    }

    const lines: PurchaseLineRequest[] = value.lines.map((line) => ({
      productId: line.productId,
      quantity: line.quantity,
      unitCost: line.unitCost,
    }));

    this.saving.set(true);
    this.formError.set(null);
    const request$ = this.currentId
      ? this.service.update(this.currentId, {
          expectedDelivery: value.expectedDelivery!,
          lines,
        } satisfies UpdatePurchaseOrderRequest)
      : this.service.create({
          supplierId: value.supplierId,
          warehouseId: value.warehouseId,
          lines,
          orderDate: value.orderDate || null,
          expectedDelivery: value.expectedDelivery!,
        } satisfies CreatePurchaseOrderRequest);

    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.alert.success(this.currentId ? 'Purchase order updated.' : 'Purchase order created.');
        void this.router.navigate(['/purchasing', saved.id]);
      },
      error: (e) => {
        this.saving.set(false);
        const mapped = applyServerErrors(this.form, e);
        const api = toApiErrorResponse(e);
        this.formError.set(
          mapped ?? (api.errors?.some((error) => error.field === 'lines') ? api.message : null),
        );
      },
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.service.getById(id).subscribe({
      next: (order) => {
        if (order.status !== 'Pending') {
          this.loadError.set('Only pending purchase orders can be edited.');
          this.loading.set(false);
          return;
        }
        this.order.set(order);
        this.form.patchValue({
          supplierId: order.supplierId,
          warehouseId: order.warehouseId,
          orderDate: order.orderDate,
          expectedDelivery: order.expectedDelivery,
        });
        this.form.controls.supplierId.disable();
        this.form.controls.warehouseId.disable();
        this.lines.clear();
        for (const line of order.lines) {
          this.lines.push(this.lineGroup(line.productId, line.quantity, line.unitCost));
        }
        this.recalculate();
        this.loading.set(false);
      },
      error: (e) => {
        this.loadError.set(toApiErrorResponse(e).message);
        this.loading.set(false);
      },
    });
  }

  private resetCreate(): void {
    this.form.reset({ supplierId: '', warehouseId: '', orderDate: null, expectedDelivery: null });
    this.form.controls.supplierId.enable();
    this.form.controls.warehouseId.enable();
    this.lines.clear();
    this.addLine();
    this.recalculate();
    this.loading.set(false);
  }

  private lineGroup(productId: string, quantity: number, unitCost: number): LineForm {
    return new FormGroup({
      productId: new FormControl(productId, {
        nonNullable: true,
        validators: [Validators.required],
      }),
      quantity: new FormControl(quantity, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(1), Validators.max(1_000_000)],
      }),
      unitCost: new FormControl(unitCost, {
        nonNullable: true,
        validators: [Validators.required, Validators.min(0)],
      }),
    });
  }

  private recalculate(): void {
    const total = this.lines.controls.reduce(
      (sum, line) => sum + (line.controls.quantity.value || 0) * (line.controls.unitCost.value || 0),
      0,
    );
    this.total.set(total);
  }

  protected readonly supplierStringify: TuiStringHandler<string> = (id) =>
    this.suppliers().find((supplier) => supplier.id === id)?.name ?? '';

  protected readonly warehouseStringify: TuiStringHandler<string> = (id) => {
    const warehouse = this.warehouses().find((item) => item.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : '';
  };

  protected readonly productStringify: TuiStringHandler<string> = (id) => {
    const product = this.products().find((item) => item.id === id);
    return product ? `${product.name} · ${product.sku}` : '';
  };
}
