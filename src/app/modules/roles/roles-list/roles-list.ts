import { Component, inject, signal } from '@angular/core';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { UI } from '@shared/ui';
import { TuiDialogService } from '@taiga-ui/core';
import { AlertService } from '@core/services/alert.service';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { RolesService } from '../data/roles.service';
import { RoleResponse, isAdminRole, isSystemRole } from '../data/models';
import { listState } from '@shared/data/list-state';
import { PageQuery } from '../../models';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';

@Component({
  selector: 'app-roles-list',
  imports: [
    ...UI,
    PageHeader,
    PageLoader,
    EmptyState,
    ErrorState,
    HasPermissionDirective,
  ],
  template: `
    <div class="page">
      <app-page-header
        heading="Roles"
        subtitle="Roles group permissions that are assigned to users"
        [breadcrumbs]="[{ label: 'Administration' }, { label: 'Roles' }]"
      >
        <button
          *hasPermission="'roles.write'"
          tuiButton
          size="m"
          iconStart="@tui.plus"
          routerLink="new"
        >
          New role
        </button>
      </app-page-header>

      @let s = roles;

      @if (s.initialLoading()) {
        <page-loader />
      } @else if (s.error() && !s.data()) {
        <app-error-state [message]="s.error()!" (retry)="s.reload()" />
      } @else if (s.data(); as page) {
        @if (s.error()) {
          <div tuiNotification appearance="negative" size="m" class="inline-error">
            {{ s.error() }}
            <button tuiLink type="button" (click)="s.reload()">Retry</button>
          </div>
        }

        @if (page.total === 0) {
          <app-empty-state
            icon="@tui.shield"
            heading="No roles yet"
            message="Create a role and choose its permissions."
          >
            <a
              *hasPermission="'roles.write'"
              tuiButton
              size="s"
              iconStart="@tui.plus"
              routerLink="new"
              >New role</a
            >
          </app-empty-state>
        } @else {
          <div class="grid-3">
            @for (role of page.items; track role.id) {
              <section tuiCardLarge appearance="outline-grayscale">
                <header tuiHeader="h5">
                  <h3 tuiTitle>
                    {{ role.name }}
                    @if (isSystem(role.id)) {
                      <span tuiSubtitle>System role</span>
                    }
                  </h3>
                  <div tuiAccessories>
                    @if (!isAdmin(role.id)) {
                      <a
                        *hasPermission="'roles.write'"
                        tuiIconButton
                        appearance="flat-grayscale"
                        size="xs"
                        iconStart="@tui.pencil"
                        [routerLink]="[role.id, 'edit']"
                        >Edit</a
                      >
                    }
                    @if (!isSystem(role.id)) {
                      <button
                        *hasPermission="'roles.write'"
                        tuiIconButton
                        appearance="flat-destructive"
                        size="xs"
                        iconStart="@tui.trash-2"
                        type="button"
                        (click)="delete(role.id)"
                      >
                        Delete
                      </button>
                    }
                  </div>
                </header>
                @if (isAdmin(role.id)) {
                  <div class="groups">
                    <span appearance="positive" tuiBadge>
                      <strong>All permissions</strong>
                    </span>
                    <p class="muted">Admin permissions are managed by the application.</p>
                  </div>
                } @else {
                  <div class="groups">
                    @for (g of groups(role); track g.module) {
                      <section class="group">
                        <label class="group__head">
                          <strong>{{ g.label }}</strong>
                        </label>
                        @for (code of g.codes; track code) {
                          <label class="item">
                            {{ code.split('.')[1] }}
                          </label>
                        }
                      </section>
                    }
                  </div>
                }
              </section>
            }
          </div>
        }
      }
    </div>
  `,
  styles: `
    .inline-error {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    .groups {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(14rem, 1fr));
      gap: 1rem;
    }
    .group {
      display: flex;
      flex-direction: column;
    }
    .group__head {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }
    .item {
      display: flex;
      align-items: center;
      padding-inline-start: 1.5rem;
    }
  `,
})
export class RolesList {
  private readonly service = inject(RolesService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);

  protected readonly query = signal<PageQuery>({ page: 1, pageSize: 100 });
  protected readonly roles = listState(this.query, (q) => this.service.list(q));

  protected isAdmin(id: string): boolean {
    return isAdminRole(id);
  }

  protected isSystem(id: string): boolean {
    return isSystemRole(id);
  }

  protected groups(role: RoleResponse) {
    const map = new Map<string, string[]>();
    for (const code of role.permissions) {
      const module = code.split('.')[0];
      map.set(module, [...(map.get(module) ?? []), code]);
    }
    return [...map].map(([module, codes]) => ({
      module,
      label: this.service.humanize(module),
      codes,
    }));
  }

  protected delete(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete role ?',
        size: 's',
        data: { content: 'The role will be deleted.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('Role deleted.');
          this.roles.reload();
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
