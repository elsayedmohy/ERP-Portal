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
import { PermissionGroup, RoleResponse, isAdminRole, isSystemRole } from '../data/models';
import { groupPermissions, permissionLabel } from '../data/permission-groups';
import { listState } from '@shared/data/list-state';
import { PageQuery } from '../../models';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';

@Component({
  selector: 'app-roles-list',
  imports: [...UI, PageHeader, PageLoader, EmptyState, ErrorState, HasPermissionDirective],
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
          <ul class="roles">
            @for (role of page.items; track role.id) {
              <li tuiCardLarge appearance="outline-grayscale" class="role">
                <div class="about">
                  <h2>{{ role.name }}</h2>
                  <p class="muted">
                    {{ isSystem(role.id) ? 'System role' : 'Custom role' }}
                    @if (!isAdmin(role.id)) {
                      · {{ role.permissions.length }}
                      {{ role.permissions.length === 1 ? 'permission' : 'permissions' }}
                    }
                  </p>
                  <div *hasPermission="'roles.write'" class="actions">
                    @if (!isAdmin(role.id)) {
                      <a tuiButton appearance="secondary" size="s" [routerLink]="[role.id, 'edit']"
                        >Edit<span class="sr-only"> {{ role.name }}</span></a
                      >
                    }
                    @if (!isSystem(role.id)) {
                      <button
                        tuiButton
                        appearance="flat-destructive"
                        size="s"
                        type="button"
                        (click)="delete(role)"
                      >
                        Delete<span class="sr-only"> {{ role.name }}</span>
                      </button>
                    }
                  </div>
                </div>
                @if (isAdmin(role.id)) {
                  <p class="access">
                    <strong>Everything</strong>
                    <span class="muted">Managed by the application, so it can't be edited.</span>
                  </p>
                } @else {
                  <dl class="access">
                    @for (g of groups(role.permissions); track g.module) {
                      <div>
                        <dt>{{ g.label }}</dt>
                        <dd>{{ actions(g) }}</dd>
                      </div>
                    } @empty {
                      <div><dt>No permissions</dt></div>
                    }
                  </dl>
                }
              </li>
            }
          </ul>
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
    .roles {
      display: grid;
      gap: 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
      container-type: inline-size;
    }
    .role {
      display: grid;
      grid-template-columns: 13rem minmax(0, 1fr);
      gap: 1.25rem 2rem;
      align-items: start;
    }
    h2 {
      margin: 0;
      font: var(--tui-typography-heading-h6);
      overflow-wrap: anywhere;
    }
    .about p {
      margin: 0.25rem 0 0;
      font: var(--tui-typography-body-s);
    }
    .actions {
      display: flex;
      gap: 0.5rem;

      &:not(:empty) {
        margin-block-start: 0.75rem;
      }
    }
    .access {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
      gap: 0.875rem 1.5rem;
      /* Over the card, which pushes its last part to the bottom. */
      margin: 0 !important;
      font: var(--tui-typography-body-s);
    }
    p.access {
      grid-template-columns: none;
      gap: 0.125rem;
    }
    dt {
      font-weight: 600;
    }
    dd {
      margin: 0.125rem 0 0;
      color: var(--tui-text-secondary);
    }
    @container (max-width: 42rem) {
      .role {
        grid-template-columns: minmax(0, 1fr);
      }
      dl.access {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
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

  protected readonly groups = groupPermissions;
  /** "View, edit, adjust stock" */
  protected actions(group: PermissionGroup): string {
    const text = group.codes.map(permissionLabel).join(', ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  protected delete({ id, name }: RoleResponse): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete role?',
        size: 's',
        data: { content: `The role ${name} will be deleted.`, yes: 'Delete', no: 'Cancel' },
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
