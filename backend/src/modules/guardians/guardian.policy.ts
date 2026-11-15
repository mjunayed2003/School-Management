import { Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type {
  AccessAction,
  AccessScope,
  ResourceAccessPolicy,
} from '../../core/access/access.types.js';
import type { GuardianProfile, GuardianQueryFilter } from './guardians.types.js';

@Injectable()
export class GuardianAccessPolicy implements ResourceAccessPolicy<
  GuardianProfile,
  GuardianQueryFilter
> {
  readonly resourceType = 'Guardian';

  async getScope(
    principal: AuthenticatedPrincipal,
    _action: AccessAction,
  ): Promise<AccessScope<GuardianQueryFilter>> {
    const role = (principal.role ?? '').toUpperCase();

    // 1. Staff and Administrative roles have full tenant-wide guardian visibility
    if (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'TEACHER' ||
      role === 'CLASS_TEACHER' ||
      role === 'ACCOUNTANT'
    ) {
      return {
        type: 'ALL',
        filter: {},
        reason: 'Staff authority to view guardian emergency contacts and billing details',
      };
    }

    // 2. Guardian: Restricted strictly to self profile
    if (role === 'GUARDIAN') {
      return {
        type: 'RESTRICTED',
        filter: { userId: principal.userId },
        reason: 'Guardian self-record scope',
      };
    }

    return {
      type: 'NONE',
      filter: { _impossible: true },
      reason: 'Role unauthorized for guardian access',
    };
  }

  async canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resource: GuardianProfile,
  ): Promise<boolean> {
    if (resource.tenantId !== principal.tenantId) {
      return false;
    }

    const role = (principal.role ?? '').toUpperCase();

    if (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'TEACHER' ||
      role === 'CLASS_TEACHER' ||
      role === 'ACCOUNTANT'
    ) {
      // Accountant/Teachers cannot delete guardians
      if (
        action === 'DELETE' &&
        (role === 'ACCOUNTANT' || role === 'TEACHER' || role === 'CLASS_TEACHER')
      ) {
        return false;
      }
      return true;
    }

    if (role === 'GUARDIAN') {
      if (action === 'DELETE') return false;
      return resource.userId === principal.userId;
    }

    return false;
  }
}
