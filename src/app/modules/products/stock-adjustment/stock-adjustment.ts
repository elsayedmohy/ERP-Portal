import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { applyServerErrors } from '@shared/forms/form-utils';
import { FieldError } from '@shared/forms/field-error';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { UI } from '@shared/ui';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { ProductDetails } from '../data/models';
import { ProductsService } from '../data/products.service';
import { StockService } from '../../stock/data/stock.service';

@Component({
  selector: 'app-stock-adjustment',
  imports: [...UI, PageHeader, PageLoader, FieldError],
  template: `
    <div class="page">
      <app-page-header
        heading="Adjust stock"
        [subtitle]="product()?.sku ?? ''"
        [breadcrumbs]="[
          { label: 'Inventory' },
          { label: 'Products', link: '/products' },
          { label: product()?.name ?? 'Product', link: '/products/' + productId },
          { label: 'Adjust stock' },
        ]"
      />
      @if (loading()) {
        <page-loader />
      } @else {
        <form tuiCardLarge appearance="outline-grayscale" tuiForm="m" [formGroup]="form" (ngSubmit)="submit()">
          @if (formError()) {
            <div tuiNotification appearance="negative" size="m">{{ formError() }}</div>
          }
          <tui-textfield tuiChevron [stringify]="warehouseStringify">
            <label tuiLabel>Warehouse</label>
            <input tuiSelect formControlName="warehouseId" />
            <tui-data-list *tuiDropdown>
              @for (item of warehouses(); track item.id) {
                <button tuiOption type="button" [value]="item.id">{{ item.code }} · {{ item.name }}</button>
              }
            </tui-data-list>
          </tui-textfield>
          <app-field-error [control]="form.controls.warehouseId" />

          <tui-textfield>
            <label tuiLabel>Quantity change (delta)</label>
            <input tuiInputNumber formControlName="delta" />
          </tui-textfield>
          <app-field-error [control]="form.controls.delta" />

          <tui-textfield>
            <label tuiLabel>Reason</label>
            <input tuiInput formControlName="reason" maxlength="500" />
          </tui-textfield>
          <app-field-error [control]="form.controls.reason" />

          <div tuiNotification appearance="info" size="s">
            Positive values add stock; negative values remove it. A removal cannot make available stock negative.
          </div>

          <footer>
            <a tuiButton appearance="secondary" size="m" routerLink="/products">Cancel</a>
            <button tuiButton size="m" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Apply' }}</button>
          </footer>
        </form>
      }
    </div>
  `,
})
export class StockAdjustment {
  private readonly service = inject(StockService);
  private readonly productsService = inject(ProductsService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  private readonly productId = this.route.snapshot.paramMap.get('id') ?? '';

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly product = signal<ProductDetails | null>(null);
  protected readonly warehouses = toSignal(
    this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Warehouse[])),
    ),
    { initialValue: [] as Warehouse[] },
  );

  protected readonly form = new FormGroup({
    warehouseId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    delta: new FormControl<number | null>(null, {
      validators: [Validators.required, nonZero],
    }),
    reason: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(500)],
    }),
  });

  constructor() {
    const warehouseId = this.route.snapshot.queryParamMap.get('warehouseId');
    if (warehouseId) this.form.controls.warehouseId.setValue(warehouseId);

    this.productsService.getById(this.productId).subscribe({
      next: (product) => {
        this.product.set(product);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  protected submit(): void {
    if (this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.formError.set(null);
    this.service.adjust(value.warehouseId, {
      productId: this.productId,
      delta: value.delta!,
      reason: value.reason.trim(),
    }).subscribe({
      next: () => {
        this.saving.set(false);
        this.alert.success('Stock adjusted.');
        void this.router.navigate(['/stock', 'warehouses', value.warehouseId]);
      },
      error: (e) => {
        this.saving.set(false);
        this.formError.set(applyServerErrors(this.form, e));
      },
    });
  }

  protected readonly warehouseStringify: TuiStringHandler<string> = (id) => {
    const warehouse = this.warehouses().find((w) => w.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : '';
  };
}

function nonZero(control: FormControl<number | null>): ValidationErrors | null {
  return control.value === 0 ? { server: 'Delta must not be zero.' } : null;
}
