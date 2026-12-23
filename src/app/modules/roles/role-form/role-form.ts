import { Component, computed, inject, input } from '@angular/core';
import { FormControl, FormGroup } from '@angular/forms';
import { PageHeader } from '@shared/components/page-header/page-header';
import { UI } from '@shared/ui';
import { RolesService } from '../data/roles.service';
import { Router } from '@angular/router';
import { AlertService } from '@core/services/alert.service';
import { minItems, requiredText } from '@shared/forms/form-utils';
import { entityForm } from '@shared/forms/entity-form';
import { PermissionGroup, RoleResponse, isAdminRole, isSystemRole } from '../data/models';
import { groupPermissions, permissionLabel } from '../data/permission-groups';
import { ErrorState } from '@shared/components/error-state/error-state';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { FieldError } from '@shared/forms/field-error';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

@Component({
  selector: 'app-role-form',
  imports: [...UI, PageHeader, PageLoader, ErrorState, FieldError],
  templateUrl: './role-form.html',
  styles: `
    .name {
      max-inline-size: 28rem;
    }
    h2 {
      margin: 0;
      font: var(--tui-typography-heading-h6);
    }
    .groups {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
      gap: 1.5rem;
      margin-block: 1rem;
    }
    .group {
      display: flex;
      flex-direction: column;
    }
    .group label {
      display: flex;
      gap: 0.625rem;
      align-items: center;
      min-block-size: 2rem;
      cursor: pointer;
    }
    .group .group__head {
      margin-block-end: 0.25rem;
      border-block-end: 1px solid var(--tui-border-normal);
      padding-block-end: 0.25rem;
    }
  `,
})
export class RoleForm {
  private readonly service = inject(RolesService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input<string>();

  protected readonly isAdmin = computed(() => isAdminRole(this.id()));
  protected readonly isSystem = computed(() => isSystemRole(this.id()));

  private readonly allPermissions = toSignal(
    this.service.permissions().pipe(catchError(() => of([] as string[]))),
    { initialValue: [] as string[] },
  );

  protected readonly groups = computed(() => groupPermissions(this.allPermissions()));
  protected readonly label = permissionLabel;

  protected readonly form = new FormGroup({
    name: requiredText(50),
    permissions: new FormControl<string[]>([], { nonNullable: true, validators: [minItems(1)] }),
  });

  protected readonly state = entityForm({
    form: this.form,
    id: this.id,
    load: (id) => this.service.getById(id),
    toFormValue: (r: RoleResponse) => ({ name: r.name, permissions: [...r.permissions] }),
    create: (p) => this.service.create(p),
    update: (id, p) => this.service.update(id, p),
    onSaved: (_, { created }) => {
      this.alert.success(created ? 'Role created.' : 'Role updated.');
      void this.router.navigate(['/roles']);
    },
  });

  private get selected(): string[] {
    return this.form.controls.permissions.value;
  }

  protected isChecked(code: string): boolean {
    return this.selected.includes(code);
  }

  protected allChecked(g: PermissionGroup): boolean {
    return g.codes.every((c) => this.selected.includes(c));
  }

  protected someChecked(g: PermissionGroup): boolean {
    return !this.allChecked(g) && g.codes.some((c) => this.selected.includes(c));
  }

  protected toggle(code: string, checked: boolean): void {
    this.set(checked ? [...this.selected, code] : this.selected.filter((c) => c !== code));
  }

  protected toggleGroup(g: PermissionGroup, checked: boolean): void {
    const rest = this.selected.filter((c) => !g.codes.includes(c));
    this.set(checked ? [...rest, ...g.codes] : rest);
  }

  protected groupValue(g: PermissionGroup): boolean | null {
    if (this.allChecked(g)) return true;
    return this.someChecked(g) ? null : false;
  }

  private set(value: string[]): void {
    const control = this.form.controls.permissions;
    control.setValue([...new Set(value)].sort());
    control.markAsDirty();
    control.markAsTouched();
  }
}
