import { Component, computed, inject, input } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of, throwError } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FieldError } from '@shared/forms/field-error';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { entityForm } from '@shared/forms/entity-form';
import { requiredNumber, requiredText } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';
import { Category } from '../../categories/data/models';
import { CategoriesService } from '../../categories/data/categories.service';
import { ProductDetails, ProductRequest } from '../data/models';
import { Material, MaterialsService } from '../../materials/data/materials.service';
import { ProductsService } from '../data/products.service';

@Component({
  selector: 'app-product-form',
  imports: [...UI, PageHeader, ErrorState, PageLoader, FieldError],
  templateUrl: './product-form.html',
})
export class ProductForm {
  private readonly service = inject(ProductsService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly materialsService = inject(MaterialsService);
  private readonly permissions = inject(PermissionService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly canViewCost = this.permissions.has('products.view-cost');

  protected readonly categories = toSignal(
    this.categoriesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([] as Category[])),
    ),
    { initialValue: [] as Category[] },
  );

  protected readonly materials = toSignal(
    this.materialsService.list().pipe(catchError(() => of([] as Material[]))),
    { initialValue: [] as Material[] },
  );

  protected readonly form = new FormGroup({
    name: requiredText(200),
    categoryId: requiredText(200),
    sku: requiredText(50),
    costPrice: new FormControl<number | null>(null, {
      validators: [Validators.min(0), Validators.max(1_000_000_000)],
    }),
    unitPrice: requiredNumber(0, Validators.min(0.01), Validators.max(1_000_000_000)),
    reorderLevel: requiredNumber(0, Validators.min(0), Validators.max(1_000_000)),
    lengthCm: new FormControl<number | null>(null, {
      validators: [Validators.min(1), Validators.max(10_000)],
    }),
    widthCm: new FormControl<number | null>(null, {
      validators: [Validators.min(1), Validators.max(10_000)],
    }),
    heightCm: new FormControl<number | null>(null, {
      validators: [Validators.min(1), Validators.max(10_000)],
    }),
    weightKg: new FormControl<number | null>(null, {
      validators: [Validators.min(0.01), Validators.max(10_000)],
    }),
    materialId: new FormControl<string | null>(null),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (p: ProductDetails) => ({
      name: p.name,
      categoryId: p.category.id,
      sku: p.sku,
      costPrice: p.costPrice,
      unitPrice: p.unitPrice,
      reorderLevel: p.reorderLevel,
      lengthCm: p.lengthCm,
      widthCm: p.widthCm,
      heightCm: p.heightCm,
      weightKg: p.weightKg,
      materialId: p.material?.id ?? null,
    }),
    toPayload: (value): ProductRequest => ({
      name: value.name.trim(),
      categoryId: value.categoryId,
      sku: value.sku.trim(),
      unitPrice: value.unitPrice,
      reorderLevel: value.reorderLevel,
      lengthCm: value.lengthCm,
      widthCm: value.widthCm,
      heightCm: value.heightCm,
      weightKg: value.weightKg,
      materialId: value.materialId || null,
      ...(this.canViewCost ? { costPrice: value.costPrice } : {}),
    }),
    create: (payload) => this.service.create(payload).pipe(catchError(mapSkuConflict)),
    update: (id, payload) =>
      this.service.update(id, payload).pipe(catchError(mapSkuConflict)),
    onSaved: (saved, { id, created }) => {
      this.alert.success(created ? 'Product created.' : 'Product updated.');
      void this.router.navigate(['/products', id ?? saved.id]);
    },
  });

  protected readonly categoryStringify: TuiStringHandler<string> = (id) =>
    this.categories().find((item) => item.id === id)?.name ?? '';

  protected readonly materialStringify: TuiStringHandler<string | null> = (id) =>
    this.materials().find((item) => item.id === id)?.name ?? '';
}

function mapSkuConflict(error: unknown) {
  const err = toApiErrorResponse(error);
  if (err.status === 409 && /sku/i.test(err.message)) {
    return throwError(() => ({
      message: err.message,
      status: 409,
      errors: [{ field: 'sku', message: err.message }],
    }));
  }

  return throwError(() => error);
}
