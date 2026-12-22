import { Component, computed, inject, signal } from '@angular/core';
import { FilterBar } from '@shared/components/filter-bar/filter-bar';
import { PageHeader } from '@shared/components/page-header/page-header';
import { UI } from '@shared/ui';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { ErrorState } from '@shared/components/error-state/error-state';
import { TableSkeleton } from '@shared/ui/skeleton/table-skeleton';
import { TuiDialogService } from '@taiga-ui/core';
import { PermissionService } from '@core/auth/permission.service';
import { AlertService } from '@core/services/alert.service';
import { listState } from '@shared/data/list-state';
import { UsersService } from '../data/users.service';
import { UserQuery, UserResponse } from '../data/models';
import { TUI_CONFIRM } from '@taiga-ui/kit';
import { filter, switchMap } from 'rxjs';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { lookup } from '@shared/data/lookup';
import { Column } from '../../models';
import { DataTable, RowAction } from '@shared/components/data-table/data-table';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { ShowroomsService } from '../../showrooms/data/showrooms.service';

@Component({
  selector: 'app-users-list',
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
  templateUrl: 'users-list.html',
})
export class UsersList {
  private readonly service = inject(UsersService);
  private readonly showroomService = inject(ShowroomsService);
  private readonly dialogs = inject(TuiDialogService);
  private readonly alert = inject(AlertService);
  private readonly permissions = inject(PermissionService);

  protected readonly query = signal<UserQuery>({ page: 1, pageSize: 20 });
  protected readonly users = listState(this.query, (q) => this.service.list(q));
  private readonly showrooms = lookup(
    computed(() => this.users.data()?.items.map((user) => user.showroomId) ?? []),
    (id) => this.showroomService.getById(id),
  );
  protected readonly extraActions = [
    { icon: '@tui.package', label: 'Warehouse access', path: 'warehouses' },
  ];
  private readonly canWrite = computed(() => this.permissions.has('users.write'));
  protected readonly rowActions = computed<RowAction[]>(() =>
    this.canWrite() ? ['edit', 'delete'] : [],
  );
  protected readonly customActions = computed(() =>
    this.canWrite() ? [{ id: 'logout', icon: '@tui.log-out', label: 'Force logout' }] : [],
  );
  protected readonly columns: Column<UserResponse>[] = [
    { key: 'name', label: 'Name', type: 'person', value: (u) => `${u.firstName} ${u.lastName}` },
    { key: 'role', label: 'Role', value: (u) => u.role.name },
    { key: 'showroom', label: 'Showroom', value: (u) => this.showroomName(u.showroomId) },
    { key: 'email', label: 'Email' },
  ];

  protected onSearch(search: string): void {
    this.query.update((q) => ({ ...q, search: search || undefined, page: 1 }));
  }

  protected onPage(e: { page: number; pageSize: number }): void {
    this.query.update((q) => ({ ...q, ...e }));
  }

  protected onCustomAction(event: { action: string; id: string }): void {
    if (event.action === 'logout') {
      this.forceLogout(event.id);
    }
  }

  protected onDelete(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Delete user ?',
        size: 's',
        data: { content: 'The user will be permanently deleted.', yes: 'Delete', no: 'Cancel' },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.delete(id)),
      )
      .subscribe({
        next: () => {
          this.alert.success('User deleted.');
          this.users.reload();
        },
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }

  private showroomName(id: string | null): string {
    if (!id) {
      return '—';
    }
    return this.showrooms().get(id)?.name ?? '—';
  }

  private forceLogout(id: string): void {
    this.dialogs
      .open<boolean>(TUI_CONFIRM, {
        label: 'Sign out everywhere ?',
        size: 's',
        data: {
          content: 'Every active session for this user will be revoked.',
          yes: 'Sign out',
          no: 'Cancel',
        },
      })
      .pipe(
        filter(Boolean),
        switchMap(() => this.service.logoutAll(id)),
      )
      .subscribe({
        next: () => this.alert.success('User signed out on all devices.'),
        error: (e) => this.alert.error(toApiErrorResponse(e).message),
      });
  }
}
