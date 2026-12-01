import { Component, computed, inject, signal } from '@angular/core';
import { FormControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { catchError, debounceTime, distinctUntilChanged, filter, map, of, switchMap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { DataTable, RowAction } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column } from '../../models';
import { Category } from '../../categories/data/models';
import { CategoriesService } from '../../categories/data/categories.service';
import { Product, ProductQuery } from '../data/models';
import { ProductsService } from '../data/products.service';
import { MaterialsService } from '../data/materials.service';
import { Material } from '../data/models';

@Component({
  selector: 'app-products-list',
  imports: [
    ...UI,
    PageHeader,
    FilterBar,
    DataTable,
    EmptyState,
    ErrorState,
    TableSkeleton,
    HasPermissionDirective,
  ],
  templateUrl: 'products-list.html',
})
export class ProductsList {
  private readonly service = inject(ProductsService);
  private readonly categoryService = inject(CategoriesService);
  private readonly materialsService = inject(MaterialsService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  protected readonly query = signal<ProductQuery>({
    page: 1,
    pageSize: 20,
  });
  protected readonly minPriceControl = new FormControl<number | null>(null);
  protected readonly maxPriceControl = new FormControl<number | null>(null);
  protected readonly materialControl = new FormControl<string | null>(null);
  protected readonly sortControl = new FormControl<string>('name');

  protected readonly products = listState(this.query, (q) => this.service.list(q));
  protected readonly rowActions = computed<RowAction[]>(() =>
    this.permissions.has('products.write') ? ['view', 'edit', 'delete'] : ['view'],
  );
  protected readonly categories = toSignal(
    this.categoryService.list({ page: 1, pageSize: 100 }).pipe(map((r) => r.items)),
    { initialValue: [] as Category[] },
  );
  protected readonly materials = toSignal(
    this.materialsService.list().pipe(catchError(() => of([] as Material[]))),
    { initialValue: [] as Material[] },
  );
  categoryControl = new FormControl<Category | null>(null);
  protected readonly sortOptions = ['name', 'sku', 'unitPrice'];

  protected readonly columns = computed<Column<Product>[]>(() => {
    const cols: Column<Product>[] = [
      { key: 'name', label: 'Name', type: 'strong' },
      { key: 'sku', label: 'SKU', type: 'mono' },
      {
        key: 'categoryId',
        label: 'Category',
        value: (row) => this.categories().find((c) => c.id === row.categoryId)?.name ?? '—',
      },
      { key: 'unitPrice', label: 'Unit price', type: 'money' },
    ];
    if (this.permissions.has('products.view-cost')) {
      cols.push({ key: 'costPrice', label: 'Cost price', type: 'money' });
    }
    cols.push(
      { key: 'stockQuantity', label: 'Available', type: 'stock' },
      { key: 'reorderLevel', label: 'Reorder level', type: 'number' },
    );
    return cols;
  });

  constructor() {
    this.categoryControl.valueChanges.subscribe((value) => {
      this.query.update((q) => ({ ...q, categoryId: value?.id || undefined, page: 1 }));
    });
    this.materialControl.valueChanges.subscribe((value) => {
      this.query.update((q) => ({ ...q, materialId: value || undefined, page: 1 }));
    });
    this.minPriceControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((value) => {
        this.query.update((q) => ({ ...q, minPrice: value ?? undefined, page: 1 }));
      });
    this.maxPriceControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((value) => {
        this.query.update((q) => ({ ...q, maxPrice: value ?? undefined, page: 1 }));
      });
    this.sortControl.valueChanges.subscribe((value) => {
      this.query.update((q) => ({ ...q, sortBy: value || undefined, page: 1 }));
    });
  }

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected onDelete(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete product ?',
        size: 's',
        data: { content: 'The product will be deleted.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Product deleted.');
          this.products.reload();
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }

  protected readonly stringify: TuiStringHandler<Category> = (cat: Category) =>
    this.categories().find((item) => item.id === cat.id)?.name ?? '';

  protected readonly materialStringify: TuiStringHandler<string | null> = (id) =>
    this.materials().find((item) => item.id === id)?.name ?? '';
}
