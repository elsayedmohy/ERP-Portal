import { computed, inject, Injectable } from '@angular/core';
import { TokenService } from './token.service';
import { PermissionCode, permissionsForRole } from './permissions';

type Requirement = PermissionCode | readonly PermissionCode[] | null | undefined;

@Injectable({ providedIn: 'root' })
export class PermissionService {
  private readonly tokens = inject(TokenService);

  readonly role = computed(() => this.tokens.userSignal()?.role.name ?? null);

  readonly permissions = computed<readonly string[]>(() => {
    const user = this.tokens.userSignal();
    if (!user) {
      return [];
    }

    if (user.permissions?.length) {
      return user.permissions;
    }

    return permissionsForRole(user.role.name);
  });

  private readonly permissionSet = computed(() => new Set(this.permissions()));

  has(code: PermissionCode): boolean {
    return this.permissionSet().has(code);
  }

  /** Empty requirement means "no restriction", so the content is visible. */
  hasAny(required: Requirement): boolean {
    const codes = toCodes(required);
    return codes.length === 0 || codes.some((code) => this.has(code));
  }

  hasAll(required: Requirement): boolean {
    const codes = toCodes(required);
    return codes.every((code) => this.has(code));
  }
}

function toCodes(required: Requirement): readonly PermissionCode[] {
  if (!required) {
    return [];
  }

  return Array.isArray(required) ? required : [required as PermissionCode];
}
