import { Component, computed, inject, signal } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { Router } from '@angular/router';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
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
import { CategoriesService } from './data/categories.service';
import { CategoryRequest } from './data/models';

@Component({
  selector: 'app-categories',
  imports: [
    ...UI, FieldError,
    PageHeader,
    DataTable,
    EmptyState,
    ErrorState,
    TableSkeleton,
    HasPermissionDirective,
  ],
  template: `
    <div class="page">
      <app-page-header
        heading="Categories"
        subtitle="Product categories used for filtering and reports"
        [breadcrumbs]="[{ label: 'Inventory' }, { label: 'Categories' }]"
      >
        <button
          *hasPermission="'categories.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          type="button"
          (click)="openNew()"
        >
          New category
        </button>
      </app-page-header>
      @let c = categories;
      @if (c.initialLoading()) {
        <app-table-skeleton [columns]="columns" [rows]="query().pageSize" />
      } @else if (c.error() && !c.data()) {
        <app-error-state [message]="c.error()!" (retry)="c.reload()" />
      } @else if (c.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.tags"
            heading="No categories yet"
            message="Create a category to organize products."
          >
            <button
              *hasPermission="'categories.write'"
              tuiButton
              size="s"
              iconStart="@tui.plus"
              type="button"
              (click)="openNew()"
            >
              New category
            </button>
          </app-empty-state>
        } @else {
          <app-data-table
            [class.refreshing]="c.loading()"
            [columns]="columns"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="rowActions()"
            (editRow)="edit($event)"
            (deleteRow)="delete($event)"
            (pageChange)="onPage($event)"
          />
        }
      }
      <ng-template
        let-observer
        [tuiDialogOptions]="{ size: 's', label: state.isEdit() ? 'Edit category' : 'New category' }"
        [tuiDialog]="dialogOpen()" (tuiDialogChange)="setDialog($event)"
      >
        <form tuiForm="m" [formGroup]="form" (ngSubmit)="state.submit()">
          @if (state.formError() ?? state.loadError()) {
            <div tuiNotification appearance="negative" size="s">{{ state.formError() ?? state.loadError() }}</div>
          }
          <tui-textfield>
            <label tuiLabel>Name</label>
            <input formControlName="name" tuiInput placeholder="Accessories" maxlength="100" />
          </tui-textfield>
          <app-field-error [control]="form.controls.name" />
          <footer>
            <button
              tuiButton
              appearance="secondary"
              size="m"
              type="button"
              (click)="observer.complete()"
            >
              Cancel
            </button>
            <button tuiButton size="m" type="submit" [disabled]="state.saving() || state.loading()">
              {{ state.saving() ? 'Saving…' : state.isEdit() ? 'Update' : 'Save' }}
            </button>
          </footer>
        </form>
      </ng-template>
    </div>
  `,
})
export class Categories {
  private readonly service = inject(CategoriesService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  protected readonly query = signal<PageQuery>({ page: 1, pageSize: 20 });
  protected readonly categories = listState(this.query, (q) => this.service.list(q));
  protected readonly rowActions = computed<RowAction[]>(() =>
    this.permissions.has('categories.write') ? ['cedit', 'delete'] : [],
  );
  protected id = signal<string | undefined>(undefined);
  protected dialogOpen = signal(false);
  protected readonly columns: Column[] = [{ key: 'name', label: 'Name', type: 'strong' }];

  protected readonly form = new FormGroup({
    name: requiredText(100),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (r: CategoryRequest) => ({ name: r.name }),
    create: (p) => this.service.create(p),
    update: (id, p) => this.service.update(id, p),
    onSaved: (_, { created }) => {
      this.alert.success(created ? 'Category created.' : 'Category updated.');
      this.categories.reload();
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

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected delete(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete category ?',
        size: 's',
        data: { content: 'The category will be deleted.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Category deleted.');
          this.categories.reload();
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
