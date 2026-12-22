import { Component, computed, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { DataTable, RowAction } from '@shared/components/data-table/data-table';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { entityForm } from '@shared/forms/entity-form';
import { FieldError } from '@shared/forms/field-error';
import { requiredText } from '@shared/forms/form-utils';
import { listState } from '@shared/data/list-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { UI } from '@shared/ui';
import { Column, PageQuery } from '../models';
import { WarehousesService } from './data/warehouses.service';

@Component({
  selector: 'app-warehouses',
  imports: [...UI, FieldError, PageHeader, DataTable, EmptyState, ErrorState, TableSkeleton, HasPermissionDirective],
  template: `
    <div class="page">
      <app-page-header
        heading="Warehouses"
        subtitle="Locations that hold stock"
        [breadcrumbs]="breadcrumbs"
      >
        <button
          *hasPermission="'warehouses.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          type="button"
          (click)="openNew()"
        >
          New warehouse
        </button>
      </app-page-header>

      @let w = warehouses;
      @if (w.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (w.error() && !w.data()) {
        <app-error-state [message]="w.error()!" (retry)="w.reload()" />
      } @else if (w.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state icon="@tui.factory" heading="No warehouses yet" message="Create a warehouse to start tracking stock.">
            <button *hasPermission="'warehouses.write'" tuiButton size="s" iconStart="@tui.plus" type="button" (click)="openNew()">New warehouse</button>
          </app-empty-state>
        } @else {
          <app-data-table
            [class.refreshing]="w.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="rowActions()"
            [customActions]="customActions()"
            (editRow)="edit($event)"
            (customAction)="openStock($event)"
            (pageChange)="onPage($event)"
          />
        }
      }

      <ng-template let-observer [tuiDialogOptions]="{ size: 's', label: state.isEdit() ? 'Edit warehouse' : 'New warehouse' }" [tuiDialog]="dialogOpen()" (tuiDialogChange)="setDialog($event)">
        <form tuiForm="m" [formGroup]="form" (ngSubmit)="state.submit()">
          @if (state.formError() ?? state.loadError()) { <div tuiNotification appearance="negative" size="s">{{ state.formError() ?? state.loadError() }}</div> }
          <tui-textfield>
            <label tuiLabel>Code</label>
            <input formControlName="code" tuiInput placeholder="MAIN" maxlength="20" />
          </tui-textfield>
          <app-field-error [control]="form.controls.code" />
          <tui-textfield>
            <label tuiLabel>Name</label>
            <input formControlName="name" tuiInput placeholder="Main warehouse" maxlength="100" />
          </tui-textfield>
          <app-field-error [control]="form.controls.name" />
          <footer>
            <button tuiButton appearance="secondary" size="m" type="button" (click)="observer.complete()">Cancel</button>
            <button tuiButton size="m" type="submit" [disabled]="state.saving() || state.loading()">{{ state.saving() ? 'Saving…' : state.isEdit() ? 'Update' : 'Save' }}</button>
          </footer>
        </form>
      </ng-template>
    </div>
  `,
})
export class Warehouses {
  private readonly service = inject(WarehousesService);
  private readonly permissions = inject(PermissionService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);

  protected readonly breadcrumbs = [{ label: 'Inventory' }, { label: 'Warehouses' }];
  protected readonly query = signal<PageQuery>({ page: 1, pageSize: 20 });
  protected readonly warehouses = listState(this.query, (q) => this.service.list(q));
  protected readonly columns: Column[] = [
    { key: 'code', label: 'Code', type: 'mono' },
    { key: 'name', label: 'Name', type: 'strong' },
  ];
  protected readonly rowActions = computed<RowAction[]>(() =>
    this.permissions.has('warehouses.write') ? ['cedit'] : [],
  );
  protected readonly customActions = computed(() =>
    this.permissions.has('products.read')
      ? [{ id: 'stock', icon: '@tui.package', label: 'View stock' }]
      : [],
  );

  protected id = signal<string | undefined>(undefined);
  protected dialogOpen = signal(false);

  protected readonly form = new FormGroup({
    code: requiredText(20),
    name: requiredText(100),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (w: { code: string; name: string }) => ({ code: w.code, name: w.name }),
    create: (p) => this.service.create(p),
    update: (id, p) => this.service.update(id, p),
    onSaved: (_, { created }) => {
      this.alert.success(created ? 'Warehouse created.' : 'Warehouse updated.');
      this.warehouses.reload();
      this.setDialog(false);
    },
  });

  protected openNew(): void {
    this.dialogOpen.set(true);
  }

  protected setDialog(open: boolean): void {
    this.dialogOpen.set(open);
    if (open) return;
    this.id.set(undefined);
    this.state.reset();
  }

  protected edit(id: string): void {
    this.id.set(id);
    this.dialogOpen.set(true);
  }

  protected openStock(e: { action: string; id: string }): void {
    void this.router.navigate(['/stock', 'warehouses', e.id]);
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }
}
