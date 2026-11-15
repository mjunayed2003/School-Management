import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../tenancy/tenant-context.interface.js';
import { AccessService } from '../access.service.js';
import type { StudentQueryFilter, StudentResource } from './student-example.types.js';

@Injectable()
export class StudentExampleService {
  // In-memory student store simulating database table
  private readonly students = new Map<string, StudentResource>();

  constructor(@Inject(AccessService) private readonly accessService: AccessService) {}

  /**
   * Test helper to seed dummy student records for demonstration and unit tests.
   */
  seedStudent(student: StudentResource): void {
    this.students.set(student.id, student);
  }

  clearStudents(): void {
    this.students.clear();
  }

  /**
   * Retrieves a single student record by ID.
   *
   * SECURITY RULES:
   * 1. Never trust IDs from client alone: loads resource strictly within tenant context.
   * 2. Checks object-level access policy via AccessService.
   * 3. When denied, returns 404 (not 403) to prevent leaking existence.
   */
  async getStudentById(
    principal: AuthenticatedPrincipal,
    studentId: string,
  ): Promise<StudentResource> {
    return this.accessService.authorizeAndLoad<StudentResource>(
      principal,
      'READ',
      'Student',
      async () => {
        const student = this.students.get(studentId);
        // Ensure tenant isolation (defense-in-depth)
        if (!student || student.tenantId !== principal.tenantId) {
          return null;
        }
        return student;
      },
    );
  }

  /**
   * Lists students with scope filtering applied at the query level.
   *
   * SECURITY RULE:
   * Never post-filter in memory: query filter is computed from AccessPolicy
   * and applied directly to the database repository query.
   */
  async listStudents(
    principal: AuthenticatedPrincipal,
    userFilter?: Partial<StudentQueryFilter>,
  ): Promise<StudentResource[]> {
    const scope = await this.accessService.getQueryScope<StudentQueryFilter>(
      principal,
      'LIST',
      'Student',
    );

    // If scope is NONE, query filter is impossible; return empty list immediately
    if (scope.type === 'NONE' || scope.filter._impossible) {
      return [];
    }

    // Merge user filter safely WITHOUT allowing client queries to override or bypass scope constraints
    let classId = scope.filter.classId;
    if (userFilter?.classId) {
      if (!scope.filter.classId) {
        classId = userFilter.classId;
      } else {
        // Intersect requested classes with authorized classes to prevent scope escalation
        const authorizedClasses: string[] =
          typeof scope.filter.classId === 'object' && 'in' in scope.filter.classId
            ? scope.filter.classId.in
            : [scope.filter.classId as string];
        const requestedClasses: string[] =
          typeof userFilter.classId === 'object' && 'in' in userFilter.classId
            ? userFilter.classId.in
            : [userFilter.classId as string];
        const allowed = requestedClasses.filter((c) => authorizedClasses.includes(c));
        if (allowed.length === 0) {
          return []; // Client tried to query a class outside their assigned scope
        }
        classId = allowed.length === 1 ? allowed[0] : { in: allowed };
      }
    }

    let sectionId = scope.filter.sectionId;
    if (userFilter?.sectionId) {
      if (!scope.filter.sectionId) {
        sectionId = userFilter.sectionId;
      } else if (scope.filter.sectionId !== userFilter.sectionId) {
        return []; // Client tried to query a section outside their assigned scope
      }
    }

    let id = scope.filter.id;
    if (userFilter?.id) {
      if (!scope.filter.id) {
        id = userFilter.id;
      } else {
        const allowedIds =
          typeof scope.filter.id === 'object' && 'in' in scope.filter.id
            ? scope.filter.id.in
            : [scope.filter.id as string];
        const requestedId = typeof userFilter.id === 'string' ? userFilter.id : '';
        if (!allowedIds.includes(requestedId)) {
          return []; // Client tried to query an ID outside their authorized linked IDs
        }
        id = requestedId;
      }
    }

    // Combine tenant filter + scope filter + safe narrowed user query at query level
    const combinedFilter: StudentQueryFilter = {
      ...scope.filter,
      ...(classId !== undefined ? { classId } : {}),
      ...(sectionId !== undefined ? { sectionId } : {}),
      ...(id !== undefined ? { id } : {}),
      ...(userFilter?.status ? { status: userFilter.status } : {}),
    };

    // Simulate repository query executing with WHERE clause derived from combinedFilter
    return this.executeRepositoryQuery(principal.tenantId, combinedFilter);
  }

  /**
   * Deletes a student record after verifying object-level authorization.
   */
  async deleteStudent(
    principal: AuthenticatedPrincipal,
    studentId: string,
  ): Promise<{ success: boolean; message: string }> {
    const student = await this.getStudentById(principal, studentId);
    await this.accessService.enforce(principal, 'DELETE', 'Student', student);

    this.students.delete(student.id);
    return {
      success: true,
      message: `Student '${student.id}' deleted successfully`,
    };
  }

  /**
   * Internal simulation of repository query execution with WHERE clause.
   */
  private executeRepositoryQuery(tenantId: string, filter: StudentQueryFilter): StudentResource[] {
    const results: StudentResource[] = [];

    for (const student of this.students.values()) {
      // 1. Tenant boundary
      if (student.tenantId !== tenantId) continue;

      // 2. ID filter
      if (filter.id) {
        if (typeof filter.id === 'string' && student.id !== filter.id) continue;
        if (
          typeof filter.id === 'object' &&
          'in' in filter.id &&
          !filter.id.in.includes(student.id)
        )
          continue;
      }

      // 3. User ID filter
      if (filter.userId && student.userId !== filter.userId) continue;

      // 4. Class ID filter
      if (filter.classId) {
        if (typeof filter.classId === 'string' && student.classId !== filter.classId) continue;
        if (
          typeof filter.classId === 'object' &&
          'in' in filter.classId &&
          !filter.classId.in.includes(student.classId)
        )
          continue;
      }

      // 5. Section ID filter
      if (filter.sectionId && student.sectionId !== filter.sectionId) continue;

      // 6. Status filter
      if (filter.status && student.status !== filter.status) continue;

      results.push(student);
    }

    return results;
  }
}
