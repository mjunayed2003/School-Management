import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { CourseRegistrationService } from '../services/course-registration.service.js';

describe('Course Registration Security & Race Condition Test Suite', () => {
  const tenantA = '11111111-1111-4111-a111-111111111111';
  const tenantB = '22222222-2222-4222-a222-222222222222';
  const studentAId = 'student-id-aaa';
  const studentBId = 'student-id-bbb';
  const studentUserAId = 'user-id-aaa';

  let mockTenantDb: any;
  let mockWindowService: any;
  let mockSemesterPublicApi: any;
  let mockStudentsService: any;
  let mockFinanceApi: any;
  let registrationService: CourseRegistrationService;

  beforeEach(() => {
    mockWindowService = {
      getActiveWindow: vi.fn().mockResolvedValue({
        id: 'window-1',
        termCode: 'SPRING-2026',
        startDate: new Date(Date.now() - 3600000), // 1 hr ago
        endDate: new Date(Date.now() + 86400000), // 1 day in future
        addDropDeadline: new Date(Date.now() + 43200000), // 12 hrs in future
        checkDuesCleared: true,
        allowLateRegistration: false,
      }),
    };

    mockSemesterPublicApi = {
      getCourseOffering: vi.fn().mockResolvedValue({
        id: 'offering-1',
        curriculumCourseId: 'curr-course-1',
        status: 'OPEN',
        sectionName: 'A',
        capacity: 40,
        enrolledCount: 10,
        curriculumCourse: {
          id: 'curr-course-1',
          curriculumId: 'curriculum-1',
          courseCode: 'CSE-111',
          creditHours: 3.0,
        },
      }),
      getCoursePrerequisites: vi.fn().mockResolvedValue([]),
      getStudentPassedCourses: vi.fn().mockResolvedValue([]),
      getCurriculumById: vi.fn().mockResolvedValue({
        id: 'curriculum-1',
        minCreditPerSemester: 12.0,
        maxCreditPerSemester: 21.0,
      }),
      reserveCourseOfferingSeat: vi.fn().mockResolvedValue({ enrolledCount: 11 }),
      releaseCourseOfferingSeat: vi.fn().mockResolvedValue({ enrolledCount: 10 }),
    };

    mockStudentsService = {
      getStudentByUserId: vi.fn().mockImplementation((tId: string, uId: string) => {
        if (uId === studentUserAId) {
          return Promise.resolve({ id: studentAId, userId: studentUserAId });
        }
        return Promise.resolve(null);
      }),
    };

    mockFinanceApi = {
      getStudentBalance: vi.fn().mockResolvedValue({
        currentBalancePoisha: 0n, // Zero dues
      }),
    };

    mockTenantDb = {
      run: vi.fn(async (tId: string, fn: any) => {
        const tx = {
          studentCourseRegistration: {
            findMany: vi.fn().mockResolvedValue([]),
            findUnique: vi.fn(),
            create: vi.fn().mockImplementation((args) => ({ id: 'reg-1', ...args.data })),
            update: vi.fn().mockImplementation((args) => ({ id: 'reg-1', ...args.data })),
          },
          registrationAuditLog: {
            create: vi.fn(),
          },
        };
        return fn(tx);
      }),
    };

    registrationService = new CourseRegistrationService(
      mockTenantDb,
      mockWindowService,
      mockSemesterPublicApi,
      mockStudentsService,
      mockFinanceApi,
    );
  });

  // =========================================================================
  // 1. Student Cannot Register for Another Student (IDOR Prevention)
  // =========================================================================
  describe('IDOR & Authorization Security Checks', () => {
    it('blocks student from registering courses under another student ID', async () => {
      // Student A principal
      const studentPrincipal = {
        userId: studentUserAId,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      // Tries to register under Student B's ID
      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentBId, // Spoofed ID
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          studentPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('blocks student from dropping another student registration', async () => {
      const studentPrincipal = {
        userId: studentUserAId,
        tenantId: tenantA,
        role: 'STUDENT',
      };

      await expect(
        registrationService.dropCourse(
          tenantA,
          {
            studentId: studentBId,
            courseOfferingId: 'offering-1',
          },
          studentPrincipal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('requires mandatory override reason when advisor/admin registers on behalf of a student', async () => {
      const advisorPrincipal = {
        userId: 'advisor-user-1',
        tenantId: tenantA,
        role: 'ADVISOR',
      };

      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'ADVISOR',
            overrideReason: '', // Missing reason
          },
          advisorPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // =========================================================================
  // 2. Prerequisite & Credit-Limit Rejection
  // =========================================================================
  describe('Prerequisite Enforcement & Credit Bounds', () => {
    it('rejects registration if student has not completed required course prerequisites', async () => {
      const principal = { userId: studentUserAId, tenantId: tenantA, role: 'STUDENT' };

      // Course requires passing MAT-101 with min GP 2.00
      mockSemesterPublicApi.getCoursePrerequisites.mockResolvedValueOnce([
        { prerequisiteCourseCode: 'MAT-101', minGradePoint: 2.0 },
      ]);

      // Student has no passed courses
      mockSemesterPublicApi.getStudentPassedCourses.mockResolvedValueOnce([]);

      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects registration if student passed prerequisite but with grade point below min requirement', async () => {
      const principal = { userId: studentUserAId, tenantId: tenantA, role: 'STUDENT' };

      // Course requires min GP 2.50
      mockSemesterPublicApi.getCoursePrerequisites.mockResolvedValueOnce([
        { prerequisiteCourseCode: 'CSE-111', minGradePoint: 2.5 },
      ]);

      // Student passed with D (2.00) < 2.50
      mockSemesterPublicApi.getStudentPassedCourses.mockResolvedValueOnce([
        { courseCode: 'CSE-111', gradePoint: 2.0 },
      ]);

      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects registration if requested credits exceed curriculum maximum allowed limit', async () => {
      const principal = { userId: studentUserAId, tenantId: tenantA, role: 'STUDENT' };

      // Curriculum maximum is 21.0 credits
      mockSemesterPublicApi.getCurriculumById.mockResolvedValueOnce({
        maxCreditPerSemester: 21.0,
      });

      // Student is already registered in 20.0 credits
      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          studentCourseRegistration: {
            findMany: vi.fn().mockResolvedValue([{ curriculumCourse: { creditHours: 20.0 } }]),
          },
        };
        return fn(tx);
      });

      // Offering requires 3.0 credits -> 20.0 + 3.0 = 23.0 > 21.0
      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // =========================================================================
  // 3. Financial Dues Clearance Block
  // =========================================================================
  describe('Financial Dues Enforcement', () => {
    it('blocks course registration if student has outstanding tuition dues and checkDuesCleared is true', async () => {
      const principal = { userId: studentUserAId, tenantId: tenantA, role: 'STUDENT' };

      // Finance API reports outstanding balance of 1500 BDT (150000 poisha)
      mockFinanceApi.getStudentBalance.mockResolvedValueOnce({
        currentBalancePoisha: 150000n,
      });

      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          principal,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // =========================================================================
  // 4. Concurrency Capacity Race Verification
  // =========================================================================
  describe('Capacity Race Protection', () => {
    it('rejects registration atomically when course offering capacity is full', async () => {
      const principal = { userId: studentUserAId, tenantId: tenantA, role: 'STUDENT' };

      // Capacity lock throws ConflictException when atomic UPDATE affects 0 rows
      mockSemesterPublicApi.reserveCourseOfferingSeat.mockRejectedValueOnce(
        new ConflictException('Course offering section capacity reached or section closed'),
      );

      await expect(
        registrationService.registerCourses(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          principal,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('simulates 10 concurrent registrations on section with only 2 seats remaining: exactly 2 succeed and 8 fail', async () => {
      let availableSeats = 2;

      mockSemesterPublicApi.reserveCourseOfferingSeat.mockImplementation(async () => {
        if (availableSeats > 0) {
          availableSeats -= 1;
          return { success: true };
        }
        throw new ConflictException('Capacity exceeded');
      });

      const attempts = Array.from({ length: 10 }, (_, i) => {
        const uId = `student-user-${i}`;
        const sId = `student-id-${i}`;

        mockStudentsService.getStudentByUserId.mockResolvedValueOnce({ id: sId, userId: uId });

        return registrationService.registerCourses(
          tenantA,
          {
            studentId: sId,
            courseOfferingIds: ['offering-1'],
            termCode: 'SPRING-2026',
            registrationType: 'SELF',
          },
          { userId: uId, tenantId: tenantA, role: 'STUDENT' },
        );
      });

      const results = await Promise.allSettled(attempts);
      const succeeded = results.filter((r) => r.status === 'fulfilled');
      const failed = results.filter((r) => r.status === 'rejected');

      expect(succeeded.length).toBe(2);
      expect(failed.length).toBe(8);
      expect(availableSeats).toBe(0);
    });
  });

  // =========================================================================
  // 5. Add/Drop Deadline Enforcement
  // =========================================================================
  describe('Add/Drop Deadline Verification', () => {
    it('rejects drop request if current time is past the registration window add/drop deadline', async () => {
      const principal = { userId: studentUserAId, tenantId: tenantA, role: 'STUDENT' };

      // Window deadline expired 1 hour ago
      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          studentCourseRegistration: {
            findUnique: vi.fn().mockResolvedValue({
              id: 'reg-1',
              status: 'REGISTERED',
              courseOfferingId: 'offering-1',
              registrationWindow: {
                addDropDeadline: new Date(Date.now() - 3600000), // Expired
              },
              courseOffering: { curriculumCourse: { courseCode: 'CSE-111' } },
            }),
          },
        };
        return fn(tx);
      });

      await expect(
        registrationService.dropCourse(
          tenantA,
          {
            studentId: studentAId,
            courseOfferingId: 'offering-1',
          },
          principal,
        ),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // =========================================================================
  // 6. Cross-Tenant Registration Isolation
  // =========================================================================
  describe('Cross-Tenant Data Isolation', () => {
    it('prevents Tenant B from viewing or accessing Tenant A student course registrations', async () => {
      mockTenantDb.run.mockImplementation(async (tId: string, fn: any) => {
        const tx = {
          studentCourseRegistration: {
            findMany: vi.fn().mockImplementation(({ where }) => {
              if (where.tenantId === tenantA) {
                return [{ id: 'reg-a1', studentId: studentAId, tenantId: tenantA }];
              }
              return [];
            }),
          },
        };
        return fn(tx);
      });

      const tenantAResults = await registrationService.listStudentRegistrations(
        tenantA,
        studentAId,
      );
      expect(tenantAResults).toHaveLength(1);

      const tenantBResults = await registrationService.listStudentRegistrations(
        tenantB,
        studentAId,
      );
      expect(tenantBResults).toHaveLength(0);
    });
  });
});
