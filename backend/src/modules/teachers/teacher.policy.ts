import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type {
  AccessAction,
  AccessScope,
  ResourceAccessPolicy,
} from '../../core/access/access.types.js';
import type { TeacherProfile, TeacherQueryFilter } from './teachers.types.js';

@Injectable()
export class TeacherAccessPolicy implements ResourceAccessPolicy<
  TeacherProfile,
  TeacherQueryFilter
> {
  readonly resourceType = 'Teacher';

  async getScope(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
  ): Promise<AccessScope<TeacherQueryFilter>> {
    const role = (principal.role ?? '').toUpperCase();

    // 1. Management Authority: SUPER_ADMIN, OWNER, ADMIN, PRINCIPAL, HEADMASTER
    if (
      role === 'SUPER_ADMIN' ||
      role === 'OWNER' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER'
    ) {
      return {
        type: 'ALL',
        filter: {},
        reason: 'Administrative authority over teachers',
      };
    }

    // 2. Teacher / Class Teacher: STRICTLY self profile only (cannot view other teachers)
    if (role === 'TEACHER' || role === 'CLASS_TEACHER') {
      if (action === 'READ' || action === 'LIST' || action === 'UPDATE') {
        return {
          type: 'RESTRICTED',
          filter: { userId: principal.userId },
          reason: 'Teacher self-only profile scope',
        };
      }
    }

    // 3. Other authenticated non-teacher roles (e.g. Guardian/Student messaging lookup)
    if ((action === 'READ' || action === 'LIST') && (role === 'GUARDIAN' || role === 'STUDENT')) {
      return {
        type: 'ALL',
        filter: { status: 'ACTIVE' },
        reason: 'Active teacher directory for student/guardian communication',
      };
    }

    // Default: Deny
    return {
      type: 'NONE',
      filter: { _impossible: true },
      reason: 'Role unauthorized for teacher management',
    };
  }

  async canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resource: TeacherProfile,
  ): Promise<boolean> {
    if (resource.tenantId !== principal.tenantId) {
      return false;
    }

    const role = (principal.role ?? '').toUpperCase();

    if (
      role === 'SUPER_ADMIN' ||
      role === 'OWNER' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER'
    ) {
      return true;
    }

    if (role === 'TEACHER' || role === 'CLASS_TEACHER') {
      if (action === 'READ' || action === 'LIST' || action === 'UPDATE') {
        return resource.userId === principal.userId;
      }
      return false;
    }

    if ((action === 'READ' || action === 'LIST') && (role === 'GUARDIAN' || role === 'STUDENT')) {
      return true;
    }

    return false;
  }
}
