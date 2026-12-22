import { Component, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { Observable, catchError, map, of } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { RemoteSelect } from '@shared/components/remote-select/remote-select';
import { FieldError } from '@shared/forms/field-error';
import { applyServerErrors, clearServerErrors, minItems, requiredText } from '@shared/forms/form-utils';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { UI } from '@shared/ui';
import { PageQuery, PagedResult } from '../../models';
import { ProductOption } from '../../products/data/models';
import { ProductsService } from '../../products/data/products.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { StockService } from '../data/stock.service';

type LineForm = FormGroup<{
  productId: FormControl<string>;
  quantity: FormControl<number>;
}>;

@Component({
  selector: 'app-transfer-form',
  imports: [...UI, RemoteSelect, PageHeader, PageLoader, FieldError],
  template: `
    <div class="page">
      <app-page-header
        heading="New stock transfer"
        subtitle="Dispatch available stock to another warehouse"
        [breadcrumbs]="[
          { label: 'Stock', link: '/stock/warehouses' },
          { label: 'Transfers', link: '/stock/transfers' },
          { label: 'New' },
        ]"
      />
      @if (loading()) {
        <page-loader />
      } @else {
        <form tuiCardLarge appearance="outline-grayscale" tuiForm="m" [formGroup]="form" (ngSubmit)="submit()">
          @if (formError()) {
            <div tuiNotification appearance="negative" size="m">{{ formError() }}</div>
          }
          <div class="grid-2">
            <div class="field">
            <tui-textfield tuiChevron [stringify]="warehouseStringify">
              <label tuiLabel>From warehouse</label>
              <input tuiSelect formControlName="fromWarehouseId" />
              <tui-data-list *tuiDropdown>
                @for (warehouse of warehouses(); track warehouse.id) {
                  <button tuiOption type="button" [value]="warehouse.id">{{ warehouse.code }} · {{ warehouse.name }}</button>
                }
              </tui-data-list>
            </tui-textfield>
            <app-field-error [control]="form.controls.fromWarehouseId" />
            </div>

            <div class="field">
            <tui-textfield tuiChevron [stringify]="warehouseStringify">
              <label tuiLabel>To warehouse</label>
              <input tuiSelect formControlName="toWarehouseId" />
              <tui-data-list *tuiDropdown>
                @for (warehouse of warehouses(); track warehouse.id) {
                  <button tuiOption type="button" [value]="warehouse.id">{{ warehouse.code }} · {{ warehouse.name }}</button>
                }
              </tui-data-list>
            </tui-textfield>
            <app-field-error [control]="form.controls.toWarehouseId" />
            </div>
          </div>

          <div class="field">
          <tui-textfield>
            <label tuiLabel>Reason</label>
            <input tuiInput formControlName="reason" maxlength="500" placeholder="Rebalancing stock" />
          </tui-textfield>
          <app-field-error [control]="form.controls.reason" />
          </div>

          <header tuiHeader="h5"><h3 tuiTitle>Lines</h3></header>
          @if (form.controls.lines.touched && form.controls.lines.invalid) {
            <div tuiNotification appearance="negative" size="s">Add at least one product line.</div>
          }
          <div formArrayName="lines">
            @for (line of lines.controls; track $index; let i = $index) {
              <div class="line-row" [formGroupName]="i">
                <div>
                <app-remote-select
                  label="Product"
                  [control]="line.controls.productId"
                  [search]="searchProduct"
                  [getById]="getProduct"
                  [format]="productLabel"
                />
                  <app-field-error [control]="line.controls.productId" />
                </div>
                <div>
                <tui-textfield>
                  <label tuiLabel>Quantity</label>
                  <input tuiInputNumber formControlName="quantity" [min]="1" />
                </tui-textfield>
                  <app-field-error [control]="line.controls.quantity" />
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

          <footer>
            <a tuiButton appearance="secondary" size="m" routerLink="/stock/transfers">Cancel</a>
            <button tuiButton size="m" type="submit" [disabled]="saving()">{{ saving() ? 'Saving…' : 'Dispatch transfer' }}</button>
          </footer>
        </form>
      }
    </div>
  `,
  styles: `
    .line-row {
      display: grid;
      grid-template-columns: minmax(0, 2fr) minmax(8rem, 1fr) auto;
      gap: 0.75rem;
      align-items: start;
      margin-bottom: 0.75rem;
    }
  `,
})
export class TransferForm {
  private readonly service = inject(StockService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly productsService = inject(ProductsService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly warehouses = toSignal(
    this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Warehouse[])),
      map((items) => {
        this.loading.set(false);
        return items;
      }),
    ),
    { initialValue: [] as Warehouse[] },
  );
  protected readonly searchProduct = (query: PageQuery): Observable<PagedResult<ProductOption>> =>
    this.productsService.list(query);
  protected readonly getProduct = (id: string): Observable<ProductOption> =>
    this.productsService.getById(id);
  protected readonly productLabel = (product: ProductOption): string => `${product.name} · ${product.sku}`;

  protected readonly form = new FormGroup({
    fromWarehouseId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    toWarehouseId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    reason: requiredText(500),
    lines: new FormArray<LineForm>([], [minItems(1)]),
  });

  protected get lines(): FormArray<LineForm> {
    return this.form.controls.lines;
  }

  protected addLine(): void {
    this.lines.push(
      new FormGroup({
        productId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        quantity: new FormControl(1, {
          nonNullable: true,
          validators: [Validators.required, Validators.min(1), Validators.max(1_000_000)],
        }),
      }),
    );
  }

  protected removeLine(index: number): void {
    this.lines.removeAt(index);
    this.lines.markAsTouched();
  }

  protected submit(): void {
    if (this.saving()) return;
    clearServerErrors(this.form);
    const value = this.form.getRawValue();
    if (value.fromWarehouseId === value.toWarehouseId) {
      this.form.controls.toWarehouseId.setErrors({ server: 'Source and destination warehouses must differ.' });
      this.form.controls.toWarehouseId.markAsTouched();
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const ids = value.lines.map((line) => line.productId);
    if (new Set(ids).size !== ids.length) {
      this.formError.set('Each product can appear only once in a transfer.');
      return;
    }

    this.saving.set(true);
    this.formError.set(null);
    this.service
      .createTransfer({
        fromWarehouseId: value.fromWarehouseId,
        toWarehouseId: value.toWarehouseId,
        reason: value.reason.trim(),
        lines: value.lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
      })
      .subscribe({
        next: (transfer) => {
          this.saving.set(false);
          this.alert.success('Transfer dispatched.');
          void this.router.navigate(['/stock', 'transfers', transfer.id]);
        },
        error: (e) => {
          this.saving.set(false);
          const mapped = applyServerErrors(this.form, e);
          const api = toApiErrorResponse(e);
          this.formError.set(
            mapped ??
              (api.errors?.some((error) => error.field === 'lines') ? api.message : null),
          );
        },
      });
  }

  protected readonly warehouseStringify: TuiStringHandler<string> = (id) => {
    const warehouse = this.warehouses().find((w) => w.id === id);
    return warehouse ? `${warehouse.code} · ${warehouse.name}` : '';
  };
}
