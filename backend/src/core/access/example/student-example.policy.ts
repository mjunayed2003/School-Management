import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../tenancy/tenant-context.interface.js';
import type { AccessAction, AccessScope, ResourceAccessPolicy } from '../access.types.js';
import type {
  StudentQueryFilter,
  StudentResource,
  StudentScopeProvider,
} from './student-example.types.js';

@Injectable()
export class StudentAccessPolicy implements ResourceAccessPolicy<
  StudentResource,
  StudentQueryFilter
> {
  readonly resourceType = 'Student';

  constructor(
    @Inject('StudentScopeProvider')
    private readonly scopeProvider: StudentScopeProvider,
  ) {}

  /**
   * Generates query-level scope filter for lists and repository find operations.
   */
  async getScope(
    principal: AuthenticatedPrincipal,
    _action: AccessAction,
  ): Promise<AccessScope<StudentQueryFilter>> {
    const role = (principal.role ?? '').toUpperCase();

    // 1. Tenant-Wide Full Scope: Principal, Admin, Accountant, Super Admin
    if (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'ACCOUNTANT'
    ) {
      return {
        type: 'ALL',
        filter: {},
        reason: 'Tenant administrative authority',
      };
    }

    // 2. Guardian: Restricted strictly to linked children
    if (role === 'GUARDIAN') {
      const linkedStudentIds = await this.scopeProvider.getLinkedStudentIdsForGuardian(
        principal.tenantId,
        principal.userId,
      );

      if (linkedStudentIds.length === 0) {
        return {
          type: 'NONE',
          filter: { _impossible: true },
          reason: 'No linked children found for guardian',
        };
      }

      return {
        type: 'RESTRICTED',
        filter: { id: { in: linkedStudentIds } },
        reason: 'Guardian linked children scope',
      };
    }

    // 3. Student: Restricted strictly to self
    if (role === 'STUDENT') {
      return {
        type: 'RESTRICTED',
        filter: { userId: principal.userId },
        reason: 'Student self-record scope',
      };
    }

    // 4. Class Teacher: Restricted to their assigned section
    if (role === 'CLASS_TEACHER') {
      const sectionId = await this.scopeProvider.getAssignedSectionIdForClassTeacher(
        principal.tenantId,
        principal.userId,
      );

      if (!sectionId) {
        return {
          type: 'NONE',
          filter: { _impossible: true },
          reason: 'No section assigned to class teacher',
        };
      }

      return {
        type: 'RESTRICTED',
        filter: { sectionId },
        reason: 'Class teacher section scope',
      };
    }

    // 5. Subject Teacher: Restricted to students in their assigned classes/subjects
    if (role === 'TEACHER') {
      const assignedClassIds = await this.scopeProvider.getAssignedClassIdsForTeacher(
        principal.tenantId,
        principal.userId,
      );

      if (assignedClassIds.length === 0) {
        return {
          type: 'NONE',
          filter: { _impossible: true },
          reason: 'No classes assigned to teacher',
        };
      }

      return {
        type: 'RESTRICTED',
        filter: { classId: { in: assignedClassIds } },
        reason: 'Teacher assigned classes scope',
      };
    }

    // 6. Librarian: Only library-related data; denied personal student records
    if (role === 'LIBRARIAN') {
      return {
        type: 'NONE',
        filter: { _impossible: true },
        reason: 'Librarians cannot access student personal records',
      };
    }

    // Default deny-by-default
    return {
      type: 'NONE',
      filter: { _impossible: true },
      reason: 'Role unauthorized for student access',
    };
  }

  /**
   * Evaluates object-level access on a single loaded Student record.
   */
  async canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resource: StudentResource,
  ): Promise<boolean> {
    // Cross-tenant check (defense-in-depth in addition to PostgreSQL RLS)
    if (resource.tenantId !== principal.tenantId) {
      return false;
    }

    const role = (principal.role ?? '').toUpperCase();

    // 1. Tenant-Wide Full Scope
    if (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'ACCOUNTANT'
    ) {
      // Accountant cannot delete student records
      if (action === 'DELETE' && role === 'ACCOUNTANT') {
        return false;
      }
      return true;
    }

    // Non-admin roles (Guardian, Student, Teacher, Librarian) can NEVER delete students
    if (action === 'DELETE') {
      return false;
    }

    // 2. Guardian: Only linked children
    if (role === 'GUARDIAN') {
      return resource.guardianUserIds.includes(principal.userId);
    }

    // 3. Student: Only self
    if (role === 'STUDENT') {
      return resource.userId === principal.userId;
    }

    // 4. Class Teacher: Only their assigned section
    if (role === 'CLASS_TEACHER') {
      const sectionId = await this.scopeProvider.getAssignedSectionIdForClassTeacher(
        principal.tenantId,
        principal.userId,
      );
      return sectionId !== null && resource.sectionId === sectionId;
    }

    // 5. Subject Teacher: Only students in their assigned classes
    if (role === 'TEACHER') {
      const assignedClassIds = await this.scopeProvider.getAssignedClassIdsForTeacher(
        principal.tenantId,
        principal.userId,
      );
      return assignedClassIds.includes(resource.classId);
    }

    // 6. Librarian: No access to student personal records
    if (role === 'LIBRARIAN') {
      return false;
    }

    return false;
  }
}
