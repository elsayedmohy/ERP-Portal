import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PermissionService } from '@core/auth/permission.service';
import { PermissionCode } from '@core/auth/permissions';

/**
 * Route guard for a permission code (or any of several codes).
 * Unauthenticated users are handled by `authGuard` on the parent route.
 */
export function permissionGuard(...required: PermissionCode[]): CanActivateFn {
  return () => {
    const permissions = inject(PermissionService);
    const router = inject(Router);

    if (permissions.hasAny(required)) {
      return true;
    }

    return router.createUrlTree(['/forbidden']);
  };
}
