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

    // 1. Management Authority: SUPER_ADMIN, ADMIN, PRINCIPAL
    if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL') {
      return {
        type: 'ALL',
        filter: {},
        reason: 'Administrative authority over teachers',
      };
    }

    // 2. Read Actions: All authenticated tenant members can view the teacher directory
    if (action === 'READ' || action === 'LIST') {
      return {
        type: 'ALL',
        filter: { status: 'ACTIVE' },
        reason: 'Tenant-wide active teacher directory access',
      };
    }

    // 3. Mutation Actions for Teacher: Self profile update
    if (role === 'TEACHER' || role === 'CLASS_TEACHER') {
      if (action === 'UPDATE') {
        return {
          type: 'RESTRICTED',
          filter: { userId: principal.userId },
          reason: 'Teacher self profile update',
        };
      }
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

    if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL') {
      return true;
    }

    if (action === 'READ' || action === 'LIST') {
      return true;
    }

    if (action === 'UPDATE' && (role === 'TEACHER' || role === 'CLASS_TEACHER')) {
      return resource.userId === principal.userId;
    }

    return false;
  }
}
