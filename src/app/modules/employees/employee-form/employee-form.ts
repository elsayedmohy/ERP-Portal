import { Component, effect, inject, input } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { catchError, map, of } from 'rxjs';
import { AlertService } from '@core/services/alert.service';
import { PermissionService } from '@core/auth/permission.service';
import { ErrorState } from '@shared/components/error-state/error-state';
import { FieldError } from '@shared/forms/field-error';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { entityForm } from '@shared/forms/entity-form';
import { requiredText } from '@shared/forms/form-utils';
import { UI } from '@shared/ui';
import { Department } from '../../departments/data/models';
import { DepartmentsService } from '../../departments/data/departments.service';
import { Employee, EmployeeRequest, UpdateEmployeeRequest } from '../data/models';
import { EmployeesService } from '../data/employees.service';

@Component({
  selector: 'app-employee-form',
  imports: [...UI, PageHeader, ErrorState, PageLoader, FieldError],
  templateUrl: './employee-form.html',
})
export class EmployeeForm {
  private readonly service = inject(EmployeesService);
  private readonly departmentsService = inject(DepartmentsService);
  private readonly permissions = inject(PermissionService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();
  protected readonly canViewSalary = this.permissions.has('employees.view-salary');

  protected readonly departments = toSignal(
    this.departmentsService.list({ page: 1, pageSize: 100 }).pipe(map((r) => r.items), catchError(() => of([] as Department[]))),
    { initialValue: [] as Department[] },
  );

  protected readonly form = new FormGroup({
    firstName: requiredText(100),
    lastName: requiredText(100),
    email: requiredText(200, Validators.email),
    phoneNumber: requiredText(50),
    departmentId: requiredText(200),
    position: requiredText(100),
    hireDate: requiredText(50),
    salary: new FormControl<number | null>(null, {
      validators: [Validators.min(0), Validators.max(1_000_000_000)],
    }),
  });

  constructor() {
    effect(() => {
      const required = this.canViewSalary && !this.id();
      const salary = this.form.controls.salary;
      salary.setValidators([
        ...(required ? [Validators.required] : []),
        Validators.min(0),
        Validators.max(1_000_000_000),
      ]);
      salary.updateValueAndValidity({ emitEvent: false });
    });
  }

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (e: Employee) => ({
      firstName: e.firstName,
      lastName: e.lastName,
      email: e.email,
      phoneNumber: e.phoneNumber,
      departmentId: e.departmentId,
      position: e.position,
      hireDate: e.hireDate,
      salary: e.salary,
    }),
    toPayload: (value) => {
      const base = {
        firstName: value.firstName.trim(),
        lastName: value.lastName.trim(),
        phoneNumber: value.phoneNumber.trim(),
        departmentId: value.departmentId,
        position: value.position.trim(),
        hireDate: value.hireDate,
        salary: this.canViewSalary ? value.salary : null,
      };
      if (this.id()) return base as UpdateEmployeeRequest;
      return {
        ...base,
        email: value.email.trim(),
      } as EmployeeRequest;
    },
    create: (payload) => this.service.create(payload as EmployeeRequest),
    update: (id, payload) => this.service.update(id, payload as UpdateEmployeeRequest),
    onSaved: (saved, { id, created }) => {
      this.alert.success(created ? 'Employee created.' : 'Employee updated.');
      void this.router.navigate(['/employees', id ?? saved.id]);
    },
  });

  protected readonly deptStringify: TuiStringHandler<string> = (id) =>
    this.departments().find((d) => d.id === id)?.name ?? '';
}
