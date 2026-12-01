import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiDialogService } from '@taiga-ui/core';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { catchError, filter, map, of, switchMap } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { UI } from '@shared/ui';
import { DepartmentsService } from '../../departments/data/departments.service';
import { Department } from '../../departments/data/models';
import { Employee } from '../data/models';
import { EmployeesService } from '../data/employees.service';

@Component({
  selector: 'app-employee-detail',
  imports: [...UI, PageHeader, PageLoader, ErrorState, HasPermissionDirective],
  template: `
    <div class="page">
      @if (loading()) {
        <page-loader />
      } @else if (loadError()) {
        <app-error-state heading="Couldn't load employee" [message]="loadError()!" [retryable]="false">
          <a tuiButton size="s" appearance="secondary" routerLink="/employees">Back to employees</a>
        </app-error-state>
      } @else if (employee(); as e) {
        <app-page-header
          [heading]="e.firstName + ' ' + e.lastName"
          [subtitle]="e.position"
          [breadcrumbs]="[
            { label: 'HR' },
            { label: 'Employees', link: '/employees' },
            { label: e.firstName + ' ' + e.lastName },
          ]"
        >
          <a *hasPermission="'employees.write'" tuiButton appearance="secondary" size="m" iconStart="@tui.pencil" [routerLink]="['/employees', e.id, 'edit']">Edit</a>
          <button *hasPermission="'employees.write'" tuiButton appearance="outline-destructive" size="m" iconStart="@tui.trash-2" type="button" (click)="delete()">Delete</button>
        </app-page-header>

        <section tuiCardLarge appearance="outline-grayscale">
          <header tuiHeader="h5"><h3 tuiTitle>Employment details</h3></header>
          <dl class="dl">
            <dt>Email</dt><dd>{{ e.email }}</dd>
            <dt>Phone</dt><dd>{{ e.phoneNumber }}</dd>
            <dt>Department</dt><dd>{{ departmentName() }}</dd>
            <dt>Position</dt><dd>{{ e.position }}</dd>
            <dt>Hire date</dt><dd>{{ e.hireDate }}</dd>
            @if (canViewSalary) {
              <dt>Salary</dt><dd>{{ e.salary ?? '—' }}</dd>
            }
          </dl>
        </section>
      }
    </div>
  `,
})
export class EmployeeDetail {
  private readonly service = inject(EmployeesService);
  private readonly departmentsService = inject(DepartmentsService);
  private readonly permissions = inject(PermissionService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly employee = signal<Employee | null>(null);
  protected readonly canViewSalary = this.permissions.has('employees.view-salary');
  protected readonly departments = toSignal(
    this.departmentsService.list({ page: 1, pageSize: 100 }).pipe(map((r) => r.items), catchError(() => of([] as Department[]))),
    { initialValue: [] as Department[] },
  );
  protected readonly departmentName = computed(() => {
    const e = this.employee();
    if (!e) return '—';
    return this.departments().find((d) => d.id === e.departmentId)?.name ?? '—';
  });

  ngOnInit(): void {
    this.service.getById(this.id()).subscribe({
      next: (employee) => { this.employee.set(employee); this.loading.set(false); },
      error: (e) => { this.loadError.set(toApiErrorResponse(e).message); this.loading.set(false); },
    });
  }

  protected delete(): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete employee?',
        size: 's',
        data: { content: 'The employee will be permanently removed.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(filter(Boolean), switchMap(() => this.service.delete(this.id())))
      .subscribe({
        next: () => { this.alert.success('Employee deleted.'); void this.router.navigate(['/employees']); },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
