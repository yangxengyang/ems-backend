import { Policy } from '@nestjs/authorization';
import type { AuthenticatedUser } from '../auth.types.js';
import { ROLE_NAMES } from '../../roles/role-names.js';

@Policy()
export class AccessPolicy {
  manageRoles(user: AuthenticatedUser | null): boolean {
    return user?.roleName === ROLE_NAMES.ADMIN;
  }

  manageUsers(user: AuthenticatedUser | null): boolean {
    return user?.roleName === ROLE_NAMES.ADMIN || user?.roleName === ROLE_NAMES.HR;
  }

  manageHr(user: AuthenticatedUser | null): boolean {
    return user?.roleName === ROLE_NAMES.ADMIN || user?.roleName === ROLE_NAMES.HR;
  }

  reviewLeaves(user: AuthenticatedUser | null): boolean {
    return (
      user?.roleName === ROLE_NAMES.ADMIN ||
      user?.roleName === ROLE_NAMES.HR ||
      user?.roleName === ROLE_NAMES.MANAGER
    );
  }

  viewReports(user: AuthenticatedUser | null): boolean {
    return (
      user?.roleName === ROLE_NAMES.ADMIN ||
      user?.roleName === ROLE_NAMES.HR ||
      user?.roleName === ROLE_NAMES.MANAGER
    );
  }
}
