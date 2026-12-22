import { Component, computed, effect, inject, input } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { PageHeader } from '@shared/components/page-header/page-header';
import { UI } from '@shared/ui';
import { requiredText, strongPassword } from '@shared/forms/form-utils';
import { entityForm } from '@shared/forms/entity-form';
import { PageQuery } from '../../models';
import { UsersService } from '../data/users.service';
import { Router } from '@angular/router';
import { AlertService } from '@core/services/alert.service';
import { RemoteSelect } from '@shared/components/remote-select/remote-select';
import { FieldError } from '@shared/forms/field-error';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of } from 'rxjs';
import { RolesService } from '../../roles/data/roles.service';
import { SHOWROOM_ROLE_ID } from '../../roles/data/models';
import { UserFieldDef, UserResponse } from '../data/models';
import { TuiStringHandler } from '@taiga-ui/cdk';
import { ShowroomsService } from '../../showrooms/data/showrooms.service';
import { Showroom } from '../../showrooms/data/models';

@Component({
  selector: 'app-user-form',
  imports: [...UI, RemoteSelect, PageHeader, FieldError, ErrorState, PageLoader],
  templateUrl: 'user-form.html',
})
export class UserForm {
  private readonly service = inject(UsersService);
  private readonly rolesService = inject(RolesService);
  private readonly showroomService = inject(ShowroomsService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);
  readonly id = input<string>();

  protected readonly roles = toSignal(
    this.rolesService.list({ page: 1, pageSize: 100 }).pipe(
      map((r) => r.items),
      catchError(() => of([])),
    ),
    { initialValue: [] },
  );

  protected readonly searchShowroom = (query: PageQuery) => this.showroomService.list(query);
  protected readonly getShowroom = (id: string) => this.showroomService.getById(id);
  protected readonly showroomLabel = (showroom: Showroom): string => showroom.name;

  protected readonly form = new FormGroup({
    firstName: requiredText(100),
    lastName: requiredText(100),
    email: requiredText(256, Validators.email),
    password: requiredText(100, Validators.minLength(8), strongPassword),
    roleId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    showroomId: new FormControl('', { nonNullable: true }),
  });

  private readonly selectedRoleId = toSignal(this.form.controls.roleId.valueChanges, {
    initialValue: '',
  });

  protected readonly isShowroomRole = computed(
    () => this.selectedRoleId() === SHOWROOM_ROLE_ID,
  );

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (u: UserResponse) => ({
      firstName: u.firstName,
      lastName: u.lastName,
      email: u.email,
      roleId: u.role.id,
      showroomId: u.showroomId ?? '',
    }),
    create: (p) =>
      this.service.create({
        firstName: p.firstName,
        lastName: p.lastName,
        email: p.email,
        roleId: p.roleId,
        password: p.password,
        showroomId: this.isShowroomRole() ? p.showroomId || null : null,
      }),
    update: (id, p) =>
      this.service.update(id, {
        firstName: p.firstName,
        lastName: p.lastName,
        roleId: p.roleId,
        showroomId: this.isShowroomRole() ? p.showroomId || null : null,
      }),
    onSaved: (_, { created }) => {
      this.alert.success(created ? 'User created.' : 'User updated.');
      void this.router.navigate(['/users']);
    },
  });

  private readonly fields: UserFieldDef[] = [
    { key: 'firstName', label: 'First name', placeholder: 'Ahmed', max: 100 },
    { key: 'lastName', label: 'Last name', placeholder: 'Hassan', max: 100 },
    {
      key: 'email',
      label: 'Email',
      placeholder: 'ahmed@company.com',
      type: 'email',
      max: 256,
      lockedOnEdit: true,
    },
    {
      key: 'password',
      label: 'Password',
      placeholder: 'At least 8 characters',
      type: 'password',
      max: 100,
      createOnly: true,
    },
  ];

  protected readonly visibleFields = computed(() =>
    this.state.isEdit() ? this.fields.filter((f) => !f.createOnly) : this.fields,
  );

  protected readonly stringify: TuiStringHandler<string> = (id) =>
    this.roles().find((item) => item.id === id)?.name ?? '';

  constructor() {
    effect(() => {
      const control = this.form.controls.showroomId;
      if (this.isShowroomRole()) {
        control.addValidators(Validators.required);
      } else {
        control.removeValidators(Validators.required);
        if (control.value) {
          control.setValue('', { emitEvent: false });
        }
      }
      control.updateValueAndValidity({ emitEvent: false });
    });
  }

  ngOnInit(): void {
    if (this.id()) {
      this.form.controls.password.disable();
      this.form.controls.email.disable();
    }
  }
}
