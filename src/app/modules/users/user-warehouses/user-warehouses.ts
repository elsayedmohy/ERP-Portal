import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { PageHeader } from '@shared/components/page-header/page-header';
import { PageLoader } from '@shared/components/page-loader/page-loader';
import { ErrorState } from '@shared/components/error-state/error-state';
import { EmptyState } from '@shared/components/empty-state/empty-state';
import { HasPermissionDirective } from '@shared/directives/has-permission.directive';
import { UI } from '@shared/ui';
import { AlertService } from '@core/services/alert.service';
import { toApiErrorResponse } from '@core/utils/api-error.util';
import { catchError, forkJoin, map, of } from 'rxjs';
import { UsersService } from '../data/users.service';
import { Warehouse } from '../../warehouses/data/models';
import { WarehousesService } from '../../warehouses/data/warehouses.service';
import { UserResponse } from '../data/models';

@Component({
  selector: 'app-user-warehouses',
  imports: [...UI, PageHeader, PageLoader, ErrorState, EmptyState, HasPermissionDirective],
  templateUrl: './user-warehouses.html',
})
export class UserWarehouses {
  private readonly users = inject(UsersService);
  private readonly warehousesService = inject(WarehousesService);
  private readonly router = inject(Router);
  private readonly alert = inject(AlertService);

  readonly id = input.required<string>();

  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly warehousesError = signal(false);
  protected readonly user = signal<UserResponse | null>(null);
  protected readonly warehouses = signal<Warehouse[]>([]);
  protected readonly selected = signal<ReadonlySet<string>>(new Set());

  ngOnInit(): void {
    this.load();
  }

  protected isSelected(id: string): boolean {
    return this.selected().has(id);
  }

  protected toggle(id: string, checked: boolean): void {
    this.selected.update((current) => {
      const next = new Set(current);
      if (checked) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }

    this.saving.set(true);
    this.users
      .setWarehouses(this.id(), { warehouseIds: [...this.selected()] })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.alert.success('Warehouse access updated.');
          void this.router.navigate(['/users']);
        },
        error: (err) => {
          this.saving.set(false);
          this.alert.error(toApiErrorResponse(err).message);
        },
      });
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set(null);

    forkJoin({
      user: this.users.getById(this.id()),
      access: this.users.getWarehouses(this.id()),
      warehouses: this.warehousesService.list({ page: 1, pageSize: 100 }).pipe(
        map((result) => result.items),
        catchError(() => {
          this.warehousesError.set(true);
          return of([] as Warehouse[]);
        }),
      ),
    }).subscribe({
      next: ({ user, access, warehouses }) => {
        this.user.set(user);
        this.warehouses.set(warehouses);
        this.selected.set(new Set(access.warehouseIds));
        this.loading.set(false);
      },
      error: (err) => {
        this.loadError.set(toApiErrorResponse(err).message);
        this.loading.set(false);
      },
    });
  }
}
