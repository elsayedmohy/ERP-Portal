import { inject } from '@angular/core';
import { PermissionService } from '@core/auth/permission.service';
import { PERMISSION as P } from '@core/auth/permissions';
import { NAV } from './shell';

/** The first page the signed-in user may open. */
export function homeUrl(): string {
  const permissions = inject(PermissionService);

  if (permissions.has(P.dashboardRead)) return '/dashboard';
  if (permissions.has(P.ordersRead)) return '/orders';

  return (
    NAV.flatMap((group) => group.items).find(
      (item) => item.permission && permissions.has(item.permission),
    )?.link ?? '/profile'
  );
}
