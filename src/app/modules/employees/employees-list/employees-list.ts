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
import { Department } from '../../departments/data/models';
import { DepartmentsService } from '../../departments/data/departments.service';
import { Employee, EmployeeQuery } from '../data/models';
import { EmployeesService } from '../data/employees.service';

@Component({
  selector: 'app-employees-list',
  imports: [...UI, PageHeader, FilterBar, DataTable, EmptyState, ErrorState, TableSkeleton, HasPermissionDirective],
  template: `
    <div class="page">
      <app-page-header
        heading="Employees"
        subtitle="Staff directory, departments and positions"
        [breadcrumbs]="[{ label: 'HR' }, { label: 'Employees' }]"
      >
        <a *hasPermission="'employees.write'" tuiButton size="m" iconStart="@tui.plus" routerLink="new">New employee</a>
      </app-page-header>
      <app-filter-bar
        placeholder="Search by name, email or phone"
        [value]="query().search ?? ''"
        (search)="onSearch($event)"
      >
        <tui-textfield tuiChevron tuiTextfieldSize="m" [stringify]="deptStringify">
          <input tuiSelect placeholder="All departments" [formControl]="departmentControl" />
          <tui-data-list *tuiDropdown>
            <button tuiOption type="button" [value]="null">All departments</button>
            @for (item of departments(); track item.id) {
              <button tuiOption type="button" [value]="item.id">{{ item.name }}</button>
            }
          </tui-data-list>
        </tui-textfield>
        <tui-textfield tuiTextfieldSize="m">
          <input tuiInput placeholder="Position" [formControl]="positionControl" />
        </tui-textfield>
      </app-filter-bar>

      @let s = employees;
      @if (s.initialLoading()) {
        <app-table-skeleton [columns]="columns()" [rows]="query().pageSize" />
      } @else if (s.error() && !s.data()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (page.total === 0) {
          <app-empty-state icon="@tui.users" heading="No employees found" message="Try adjusting filters or create a new employee.">
            <a *hasPermission="'employees.write'" tuiButton size="s" iconStart="@tui.plus" routerLink="new">New employee</a>
          </app-empty-state>
        } @else {
          <app-data-table
            [class.refreshing]="s.loading()"
            [columns]="columns()"
            [rows]="page.items"
            [page]="page.page"
            [pageSize]="page.pageSize"
            [total]="page.total"
            [actions]="rowActions()"
            (deleteRow)="onDelete($event)"
            (pageChange)="onPage($event)"
            baseRoute="/employees"
          />
        }
      }
    </div>
  `,
})
export class EmployeesList {
  private readonly service = inject(EmployeesService);
  private readonly departmentsService = inject(DepartmentsService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  protected readonly query = signal<EmployeeQuery>({ page: 1, pageSize: 20 });
  protected readonly employees = listState(this.query, (q) => this.service.list(q));
  protected readonly rowActions = computed<RowAction[]>(() =>
    this.permissions.has('employees.write') ? ['view', 'edit', 'delete'] : ['view'],
  );
  protected readonly departments = toSignal(
    this.departmentsService.list({ page: 1, pageSize: 100 }).pipe(map((r) => r.items), catchError(() => of([] as Department[]))),
    { initialValue: [] as Department[] },
  );

  protected readonly departmentControl = new FormControl<string | null>(null);
  protected readonly positionControl = new FormControl('');

  protected readonly columns = computed<Column<Employee>[]>(() => {
    const cols: Column<Employee>[] = [
      {
        key: 'name',
        label: 'Name',
        type: 'strong',
        value: (r) => `${r.firstName} ${r.lastName}`,
      },
      { key: 'email', label: 'Email' },
      {
        key: 'departmentId',
        label: 'Department',
        value: (r) => this.departments().find((d) => d.id === r.departmentId)?.name ?? '—',
      },
      { key: 'position', label: 'Position' },
      { key: 'hireDate', label: 'Hire date', type: 'date' },
    ];
    if (this.permissions.has('employees.view-salary')) {
      cols.push({ key: 'salary', label: 'Salary', type: 'money' });
    }
    return cols;
  });

  constructor() {
    this.departmentControl.valueChanges.subscribe((departmentId) => {
      this.query.update((q) => ({ ...q, departmentId: departmentId || undefined, page: 1 }));
    });
    this.positionControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((position) => {
        this.query.update((q) => ({ ...q, position: position?.trim() || undefined, page: 1 }));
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
        label: 'Delete employee?',
        size: 's',
        data: { content: 'The employee will be permanently removed.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(filter(Boolean), switchMap(() => this.service.delete(id)))
      .subscribe({
        next: () => { this.alert.success('Employee deleted.'); this.employees.reload(); },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }

  protected readonly deptStringify: TuiStringHandler<string | null> = (id) =>
    this.departments().find((d) => d.id === id)?.name ?? 'All departments';
}
