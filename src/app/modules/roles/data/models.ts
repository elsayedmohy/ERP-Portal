export interface RoleSummery {
  readonly id: string;
  readonly name: string;
}

export interface RoleResponse {
  readonly id: string;
  readonly name: string;
  readonly permissions: string[];
}

export interface RoleRequest {
  name: string;
  permissions: string[];
}

export interface PermissionGroup {
  module: string;
  label: string;
  codes: string[];
}

export const ADMIN_ROLE_ID = '00000000-0000-0000-0000-000000000001';
export const SHOWROOM_ROLE_ID = '00000000-0000-0000-0000-000000000006';
export const SHOWROOM_ROLE_NAME = 'ShowroomUser';

export const SYSTEM_ROLE_IDS: readonly string[] = [
  ADMIN_ROLE_ID,
  '00000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000005',
  SHOWROOM_ROLE_ID,
  '00000000-0000-0000-0000-000000000007',
];

export function isAdminRole(id: string | null | undefined): boolean {
  return id === ADMIN_ROLE_ID;
}

export function isSystemRole(id: string | null | undefined): boolean {
  return !!id && SYSTEM_ROLE_IDS.includes(id);
}
