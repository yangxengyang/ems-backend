export const ROLE_NAMES = {
  ADMIN: 'Admin',
  HR: 'HR',
  MANAGER: 'Manager',
  EMPLOYEE: 'Employee',
} as const;

export type RoleName = (typeof ROLE_NAMES)[keyof typeof ROLE_NAMES];

export const DEFAULT_ROLES: ReadonlyArray<{ name: RoleName; description: string }> = [
  { name: ROLE_NAMES.ADMIN, description: 'System administrator with full access' },
  { name: ROLE_NAMES.HR, description: 'Human resources staff managing employees, attendance, and leaves' },
  { name: ROLE_NAMES.MANAGER, description: 'Department or team manager' },
  { name: ROLE_NAMES.EMPLOYEE, description: 'Regular employee with self-service attendance and leave access' },
];
