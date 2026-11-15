import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedPrincipal } from '../../tenancy/tenant-context.interface.js';
import { TEST_TENANT_A, TEST_TENANT_B } from '../../tenancy/test-utils/tenant-fixture.js';
import { AccessService } from '../access.service.js';
import { StudentAccessPolicy } from '../example/student-example.policy.js';
import { StudentExampleService } from '../example/student-example.service.js';
import type { StudentResource, StudentScopeProvider } from '../example/student-example.types.js';
import { assertRouteAccessMatrix } from '../testing/route-scope-test-helper.js';

describe('Object-Level Access Control & Scope Policies (core/access)', () => {
  let accessService: AccessService;
  let mockScopeProvider: StudentScopeProvider;
  let studentPolicy: StudentAccessPolicy;
  let studentService: StudentExampleService;

  // Principals in Tenant A
  const principalTenantAdmin: AuthenticatedPrincipal = {
    userId: 'admin-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'ADMIN',
  };

  const principalPrincipal: AuthenticatedPrincipal = {
    userId: 'principal-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'PRINCIPAL',
  };

  const principalAccountant: AuthenticatedPrincipal = {
    userId: 'accountant-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'ACCOUNTANT',
  };

  const guardian1: AuthenticatedPrincipal = {
    userId: 'guardian-user-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'GUARDIAN',
  };

  const guardian2: AuthenticatedPrincipal = {
    userId: 'guardian-user-2',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'GUARDIAN',
  };

  const studentUser1: AuthenticatedPrincipal = {
    userId: 'student-user-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'STUDENT',
  };

  const studentUser2: AuthenticatedPrincipal = {
    userId: 'student-user-2',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'STUDENT',
  };

  const teacher1: AuthenticatedPrincipal = {
    userId: 'teacher-user-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'TEACHER',
  };

  const classTeacherA: AuthenticatedPrincipal = {
    userId: 'class-teacher-a',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'CLASS_TEACHER',
  };

  const librarian: AuthenticatedPrincipal = {
    userId: 'librarian-user-1',
    tenantId: TEST_TENANT_A.tenantId,
    role: 'LIBRARIAN',
  };

  // Cross-tenant principal
  const tenantBAdmin: AuthenticatedPrincipal = {
    userId: 'tenant-b-admin',
    tenantId: TEST_TENANT_B.tenantId,
    role: 'ADMIN',
  };

  // Test Student records
  const student1: StudentResource = {
    id: 'student-uuid-1',
    tenantId: TEST_TENANT_A.tenantId,
    fullName: 'Rahim Ahmed',
    userId: 'student-user-1',
    guardianUserIds: ['guardian-user-1'],
    classId: 'class-10',
    sectionId: 'section-10A',
    status: 'ACTIVE',
  };

  const student2: StudentResource = {
    id: 'student-uuid-2',
    tenantId: TEST_TENANT_A.tenantId,
    fullName: 'Karim Ahmed',
    userId: 'student-user-2',
    guardianUserIds: ['guardian-user-2'],
    classId: 'class-10',
    sectionId: 'section-10B',
    status: 'ACTIVE',
  };

  const student3: StudentResource = {
    id: 'student-uuid-3',
    tenantId: TEST_TENANT_A.tenantId,
    fullName: 'Fatima Begum',
    userId: 'student-user-3',
    guardianUserIds: ['guardian-user-1'], // Also child of guardian 1
    classId: 'class-9',
    sectionId: 'section-9A',
    status: 'ACTIVE',
  };

  const studentTenantB: StudentResource = {
    id: 'student-tenant-b-1',
    tenantId: TEST_TENANT_B.tenantId,
    fullName: 'Chittagong Student',
    userId: 'chittagong-user-1',
    guardianUserIds: ['guardian-b'],
    classId: 'class-11',
    sectionId: 'section-11A',
    status: 'ACTIVE',
  };

  beforeEach(() => {
    accessService = new AccessService();

    mockScopeProvider = {
      getLinkedStudentIdsForGuardian: vi
        .fn()
        .mockImplementation(async (_tenantId, guardianUserId) => {
          if (guardianUserId === 'guardian-user-1') return ['student-uuid-1', 'student-uuid-3'];
          if (guardianUserId === 'guardian-user-2') return ['student-uuid-2'];
          return [];
        }),
      getAssignedClassIdsForTeacher: vi
        .fn()
        .mockImplementation(async (_tenantId, teacherUserId) => {
          if (teacherUserId === 'teacher-user-1') return ['class-10']; // Assigned to class 10 only
          return [];
        }),
      getAssignedSectionIdForClassTeacher: vi
        .fn()
        .mockImplementation(async (_tenantId, teacherUserId) => {
          if (teacherUserId === 'class-teacher-a') return 'section-10A'; // Section 10A class teacher
          return null;
        }),
      getStudentIdForUser: vi.fn().mockImplementation(async (_tenantId, studentUserId) => {
        if (studentUserId === 'student-user-1') return 'student-uuid-1';
        if (studentUserId === 'student-user-2') return 'student-uuid-2';
        return null;
      }),
    };

    studentPolicy = new StudentAccessPolicy(mockScopeProvider);
    accessService.registerPolicy(studentPolicy);

    studentService = new StudentExampleService(accessService);
    studentService.seedStudent(student1);
    studentService.seedStudent(student2);
    studentService.seedStudent(student3);
    studentService.seedStudent(studentTenantB);
  });

  describe('1. IDOR Prevention & Existence Enumeration Defense', () => {
    it('returns 404 (NotFoundException) when accessing resource outside caller scope (never 403)', async () => {
      // Guardian 1 tries to access Student 2 (belongs to Guardian 2)
      await expect(studentService.getStudentById(guardian1, student2.id)).rejects.toThrow(
        NotFoundException,
      );

      // Verify the error is specifically 404, not 403
      try {
        await studentService.getStudentById(guardian1, student2.id);
        expect.unreachable('Should have thrown NotFoundException');
      } catch (err: any) {
        expect(err).toBeInstanceOf(NotFoundException);
        expect(err.getStatus()).toBe(404);
        expect(err.message).toBe('Student not found');
      }
    });

    it('returns 404 identically for completely nonexistent student ID vs existing unauthorized student ID', async () => {
      // Nonexistent ID
      const nonExistentError = await studentService
        .getStudentById(guardian1, 'non-existent-uuid-999')
        .catch((e) => e);

      // Existing ID but unauthorized for guardian 1
      const unauthorizedError = await studentService
        .getStudentById(guardian1, student2.id)
        .catch((e) => e);

      expect(nonExistentError.getStatus()).toBe(404);
      expect(unauthorizedError.getStatus()).toBe(404);
      expect(nonExistentError.message).toBe(unauthorizedError.message);
    });
  });

  describe('2. Guardian Scope Rules', () => {
    it('allows guardian to view only their linked children and denies other families', async () => {
      // Guardian 1 can view student 1 and student 3
      const child1 = await studentService.getStudentById(guardian1, student1.id);
      expect(child1.id).toBe(student1.id);

      const child3 = await studentService.getStudentById(guardian1, student3.id);
      expect(child3.id).toBe(student3.id);

      // Guardian 1 cannot view student 2
      await expect(studentService.getStudentById(guardian1, student2.id)).rejects.toThrow(
        NotFoundException,
      );

      // Guardian 2 can view student 2, but cannot view student 1 or 3
      const child2 = await studentService.getStudentById(guardian2, student2.id);
      expect(child2.id).toBe(student2.id);

      await expect(studentService.getStudentById(guardian2, student1.id)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('filters list queries at query level so out-of-scope rows are never returned to guardian', async () => {
      const guardian1List = await studentService.listStudents(guardian1);
      const studentIds = guardian1List.map((s) => s.id);

      expect(studentIds).toEqual(['student-uuid-1', 'student-uuid-3']);
      expect(studentIds).not.toContain(student2.id);

      const guardian2List = await studentService.listStudents(guardian2);
      expect(guardian2List.map((s) => s.id)).toEqual(['student-uuid-2']);
    });
  });

  describe('3. Student Scope Rules', () => {
    it('restricts students strictly to their own profile and blocks other students', async () => {
      // Student 1 accesses self -> allowed
      const self = await studentService.getStudentById(studentUser1, student1.id);
      expect(self.id).toBe(student1.id);

      // Student 1 accesses Student 2 -> 404
      await expect(studentService.getStudentById(studentUser1, student2.id)).rejects.toThrow(
        NotFoundException,
      );

      // List endpoint returns only self
      const studentList = await studentService.listStudents(studentUser1);
      expect(studentList.length).toBe(1);
      expect(studentList[0]?.id).toBe(student1.id);
    });
  });

  describe('4. Teacher & Class Teacher Scope Rules', () => {
    it('restricts teacher to assigned classes and blocks unassigned classes', async () => {
      // Teacher 1 is assigned to 'class-10' (student 1 and student 2)
      const allowedStudent = await studentService.getStudentById(teacher1, student1.id);
      expect(allowedStudent.classId).toBe('class-10');

      // Student 3 is in 'class-9' (unassigned to teacher 1) -> 404
      await expect(studentService.getStudentById(teacher1, student3.id)).rejects.toThrow(
        NotFoundException,
      );

      // List query returns only students in assigned class-10
      const teacherList = await studentService.listStudents(teacher1);
      const classes = teacherList.map((s) => s.classId);
      expect(classes.every((c) => c === 'class-10')).toBe(true);
      expect(teacherList.some((s) => s.id === student3.id)).toBe(false);
    });

    it('restricts class teacher to their assigned section', async () => {
      // Class Teacher A is assigned to section-10A (student 1)
      const secAStudent = await studentService.getStudentById(classTeacherA, student1.id);
      expect(secAStudent.sectionId).toBe('section-10A');

      // Student 2 is in section-10B -> 404
      await expect(studentService.getStudentById(classTeacherA, student2.id)).rejects.toThrow(
        NotFoundException,
      );

      // List returns strictly section-10A
      const classTeacherList = await studentService.listStudents(classTeacherA);
      expect(classTeacherList.length).toBe(1);
      expect(classTeacherList[0]?.sectionId).toBe('section-10A');
    });
  });

  describe('5. Tenant Administrative Authority & Librarian Data Segregation', () => {
    it('grants whole-tenant access to Principal, Admin, and Accountant within their tenant', async () => {
      for (const adminPrincipal of [
        principalTenantAdmin,
        principalPrincipal,
        principalAccountant,
      ]) {
        const list = await studentService.listStudents(adminPrincipal);
        expect(list.length).toBe(3); // All 3 students in Tenant A
        expect(list.some((s) => s.id === studentTenantB.id)).toBe(false); // Zero cross-tenant leakage
      }
    });

    it('blocks librarian from accessing student personal records', async () => {
      // Single record lookup -> 404
      await expect(studentService.getStudentById(librarian, student1.id)).rejects.toThrow(
        NotFoundException,
      );

      // List returns empty array
      const list = await studentService.listStudents(librarian);
      expect(list).toEqual([]);
    });

    it('strictly denies cross-tenant access even for a tenant admin', async () => {
      // Tenant B Admin tries to view Tenant A student -> 404 (never leaked)
      await expect(studentService.getStudentById(tenantBAdmin, student1.id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('6. Route Scope Matrix Universal Test Helper', () => {
    it('executes assertRouteAccessMatrix test helper asserting the complete denial matrix', async () => {
      await assertRouteAccessMatrix({
        routeName: 'GET /students/:id',
        executeAsOtherTenant: () => studentService.getStudentById(tenantBAdmin, student1.id),
        executeAsSameTenantWrongScope: () => studentService.getStudentById(guardian1, student2.id),
        executeAsNoPermission: () => studentService.getStudentById(librarian, student1.id),
      });

      await assertRouteAccessMatrix({
        routeName: 'DELETE /students/:id',
        executeAsOtherTenant: () => studentService.deleteStudent(tenantBAdmin, student1.id),
        executeAsSameTenantWrongScope: () => studentService.deleteStudent(guardian1, student2.id),
        executeAsNoPermission: () => studentService.deleteStudent(librarian, student1.id),
      });
    });
  });
});
