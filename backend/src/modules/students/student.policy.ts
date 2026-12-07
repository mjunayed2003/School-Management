import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type {
  AccessAction,
  AccessScope,
  ResourceAccessPolicy,
} from '../../core/access/access.types.js';
import type { GuardiansPublicService } from '../guardians/guardians.public-api.js';
import type { TeachersPublicService } from '../teachers/teachers.public-api.js';
import type { StudentProfile, StudentQueryFilter } from './students.types.js';

@Injectable()
export class StudentAccessPolicy implements ResourceAccessPolicy<
  StudentProfile,
  StudentQueryFilter
> {
  readonly resourceType = 'Student';

  constructor(
    @Inject('TeachersPublicService')
    private readonly teachersService: TeachersPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
  ) {}

  async getScope(
    principal: AuthenticatedPrincipal,
    _action: AccessAction,
  ): Promise<AccessScope<StudentQueryFilter>> {
    const role = (principal.role ?? '').toUpperCase();

    // 1. Administrative Full Scope
    if (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER' ||
      role === 'ACCOUNTANT'
    ) {
      return {
        type: 'ALL',
        filter: {},
        reason: 'Tenant administrative authority',
      };
    }

    // 2. Class Teacher: Restricted strictly to assigned section
    if (role === 'CLASS_TEACHER') {
      const sectionId = await this.teachersService.getClassTeacherSectionId(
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
        filter: { currentSectionId: sectionId },
        reason: 'Class teacher section scope',
      };
    }

    // 3. Subject Teacher: Restricted to students in assigned sections
    if (role === 'TEACHER') {
      const sectionIds = await this.teachersService.getTeacherAssignedSectionIds(
        principal.tenantId,
        principal.userId,
      );

      if (sectionIds.length === 0) {
        return {
          type: 'NONE',
          filter: { _impossible: true },
          reason: 'No sections assigned to teacher',
        };
      }

      return {
        type: 'RESTRICTED',
        filter: { currentSectionId: { in: sectionIds } },
        reason: 'Teacher assigned sections scope',
      };
    }

    // 4. Guardian: Restricted strictly to linked children
    if (role === 'GUARDIAN') {
      const linkedStudentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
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

    // 5. Student: Restricted strictly to self profile
    if (role === 'STUDENT') {
      return {
        type: 'RESTRICTED',
        filter: { userId: principal.userId },
        reason: 'Student self-record scope',
      };
    }

    // 6. Deny-by-default for other roles (e.g. LIBRARIAN, DRIVER)
    return {
      type: 'NONE',
      filter: { _impossible: true },
      reason: 'Role unauthorized for student records',
    };
  }

  async canAccess(
    principal: AuthenticatedPrincipal,
    action: AccessAction,
    resource: StudentProfile,
  ): Promise<boolean> {
    if (resource.tenantId !== principal.tenantId) {
      return false;
    }

    const role = (principal.role ?? '').toUpperCase();

    // 1. Administrative Roles
    if (
      role === 'SUPER_ADMIN' ||
      role === 'ADMIN' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER' ||
      role === 'ACCOUNTANT'
    ) {
      if (action === 'DELETE' && role === 'ACCOUNTANT') {
        return false;
      }
      return true;
    }

    // Non-admin roles can NEVER delete student records
    if (action === 'DELETE') {
      return false;
    }

    // 2. Class Teacher: Only their assigned section
    if (role === 'CLASS_TEACHER') {
      const sectionId = await this.teachersService.getClassTeacherSectionId(
        principal.tenantId,
        principal.userId,
      );
      return sectionId !== null && resource.currentSectionId === sectionId;
    }

    // 3. Subject Teacher: Only their assigned sections
    if (role === 'TEACHER') {
      const sectionIds = await this.teachersService.getTeacherAssignedSectionIds(
        principal.tenantId,
        principal.userId,
      );
      return resource.currentSectionId ? sectionIds.includes(resource.currentSectionId) : false;
    }

    // 4. Guardian: Only linked children
    if (role === 'GUARDIAN') {
      const linkedStudentIds = await this.guardiansService.getLinkedStudentIdsForGuardian(
        principal.tenantId,
        principal.userId,
      );
      return linkedStudentIds.includes(resource.id);
    }

    // 5. Student: Only self
    if (role === 'STUDENT') {
      return resource.userId === principal.userId;
    }

    return false;
  }
}
