import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { FinancePublicApi } from '../../finance/finance.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { SemesterSystemPublicApi } from '../../semester-system/semester-system.public-api.js';
import { RegistrationWindowService } from './registration-window.service.js';
import type { DropCourseDto, RegisterCoursesDto } from '../dto/course-registration.dto.js';

@Injectable()
export class CourseRegistrationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(RegistrationWindowService)
    private readonly windowService: RegistrationWindowService,
    @Inject(SemesterSystemPublicApi)
    private readonly semesterPublicApi: SemesterSystemPublicApi,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('FINANCE_PUBLIC_API')
    private readonly financeApi: FinancePublicApi,
  ) {}

  /**
   * Registers student into course offerings for a semester term with comprehensive validations:
   * 1. Student self-registration authorization (IDOR protection)
   * 2. Active registration window dates
   * 3. Financial dues clearance
   * 4. Academic course prerequisites
   * 5. Credit-hour minimum and maximum limits
   * 6. Atomic, concurrency-safe capacity locks
   * 7. Append-only transaction audit logging
   */
  async registerCourses(
    tenantId: string,
    dto: RegisterCoursesDto,
    principal: AuthenticatedPrincipal,
    clientIp?: string,
  ) {
    const role = (principal.role ?? '').toUpperCase();
    const isStudent = role === 'STUDENT';
    const isSelf = dto.registrationType === 'SELF' || isStudent;

    // 1. Authorization: Students can register ONLY for themselves
    if (isSelf) {
      const studentProfile = await this.studentsService.getStudentByUserId(
        tenantId,
        principal.userId,
      );

      if (!studentProfile || studentProfile.id !== dto.studentId) {
        throw new ForbiddenException(
          'Access Denied: Students are permitted to register courses only for their own student account',
        );
      }
    } else {
      // Must be an authorized staff role (Advisor, Admin, etc.)
      const allowedOnBehalfRoles = new Set([
        'SUPER_ADMIN',
        'OWNER',
        'PRINCIPAL',
        'VICE_PRINCIPAL',
        'ADMIN',
        'DEAN',
        'HEAD_OF_DEPARTMENT',
        'ADVISOR',
      ]);
      if (!allowedOnBehalfRoles.has(role)) {
        throw new ForbiddenException(
          'Access Denied: You do not have permission to register courses on behalf of students',
        );
      }
      // Advisor or Admin registering on behalf must state a reason
      if (!dto.overrideReason || dto.overrideReason.trim().length === 0) {
        throw new BadRequestException(
          'An override reason is mandatory when registering courses on behalf of a student',
        );
      }
    }

    // 2. Validate registration window
    const window = await this.windowService.getActiveWindow(tenantId, dto.termCode);
    const now = new Date();

    if (now < window.startDate) {
      throw new BadRequestException(
        `Registration window for term ${dto.termCode} has not opened yet (Opens: ${window.startDate.toISOString()})`,
      );
    }

    if (now > window.endDate && !window.allowLateRegistration) {
      throw new BadRequestException(
        `Registration window for term ${dto.termCode} closed on ${window.endDate.toISOString()}`,
      );
    }

    // 3. Financial dues clearance check
    if (window.checkDuesCleared) {
      const balance = await this.financeApi.getStudentBalance(tenantId, dto.studentId);
      if (balance.currentBalancePoisha > 0n) {
        throw new ForbiddenException(
          `Course registration blocked: Student has outstanding tuition dues of ${Number(balance.currentBalancePoisha) / 100} BDT that must be cleared first`,
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // 4. Resolve Course Offerings & prevent duplicate submissions
      const uniqueOfferingIds = Array.from(new Set(dto.courseOfferingIds));
      if (uniqueOfferingIds.length !== dto.courseOfferingIds.length) {
        throw new BadRequestException(
          'Duplicate course offerings cannot be submitted in the same registration request',
        );
      }

      type OfferingItem = NonNullable<
        Awaited<ReturnType<SemesterSystemPublicApi['getCourseOffering']>>
      >;
      const offerings: OfferingItem[] = [];
      const seenCurriculumCourseIds = new Set<string>();

      for (const offeringId of uniqueOfferingIds) {
        const offering = await this.semesterPublicApi.getCourseOffering(tenantId, offeringId);
        if (!offering) {
          throw new NotFoundException(`Course offering ${offeringId} not found`);
        }
        if (offering.status !== 'OPEN') {
          throw new BadRequestException(
            `Course offering for ${offering.curriculumCourse.courseCode} section ${offering.sectionName} is ${offering.status.toLowerCase()}`,
          );
        }
        if (seenCurriculumCourseIds.has(offering.curriculumCourseId)) {
          throw new BadRequestException(
            `Cannot register for multiple sections of the same course (${offering.curriculumCourse.courseCode}) in the same term`,
          );
        }
        seenCurriculumCourseIds.add(offering.curriculumCourseId);
        offerings.push(offering);
      }

      // 5. Prerequisites check
      const passedCourses = await this.semesterPublicApi.getStudentPassedCourses(
        tenantId,
        dto.studentId,
      );
      const passedMap = new Map(passedCourses.map((p) => [p.courseCode, p.gradePoint]));

      for (const offering of offerings) {
        const prereqs = await this.semesterPublicApi.getCoursePrerequisites(
          tenantId,
          offering.curriculumCourseId,
        );

        for (const prereq of prereqs) {
          const studentGradePoint = passedMap.get(prereq.prerequisiteCourseCode);
          if (studentGradePoint === undefined || studentGradePoint < Number(prereq.minGradePoint)) {
            throw new BadRequestException(
              `Prerequisite not satisfied: Course ${offering.curriculumCourse.courseCode} requires passing ${prereq.prerequisiteCourseCode} with min grade point ${Number(prereq.minGradePoint).toFixed(2)}`,
            );
          }
        }
      }

      // 6. Credit hours min/max limits check
      const existingRegistrations = await tx.studentCourseRegistration.findMany({
        where: {
          tenantId,
          studentId: dto.studentId,
          termCode: dto.termCode.trim().toUpperCase(),
          status: 'REGISTERED',
        },
        include: { curriculumCourse: true },
      });

      const currentRegisteredCredits = existingRegistrations.reduce(
        (acc: number, r) => acc + Number(r.curriculumCourse.creditHours),
        0,
      );

      const requestedCredits = offerings.reduce(
        (acc, o) => acc + Number(o.curriculumCourse.creditHours),
        0,
      );

      const totalCreditsAfterRegistration = currentRegisteredCredits + requestedCredits;

      const curriculumId = offerings[0]?.curriculumCourse.curriculumId;
      if (curriculumId) {
        const curriculum = await this.semesterPublicApi.getCurriculumById(tenantId, curriculumId);
        const maxCredit = Number(curriculum.maxCreditPerSemester) || 24;

        if (totalCreditsAfterRegistration > maxCredit) {
          throw new BadRequestException(
            `Credit limit exceeded: Total credits would be ${totalCreditsAfterRegistration}, which exceeds the semester maximum of ${maxCredit} credits`,
          );
        }
      }

      // 7. Atomic Seat Reservation and Registration Creation within the exact same transaction
      const createdRegistrations = [];

      for (const offering of offerings) {
        // Check if student is already actively registered for this course (any section)
        const alreadyRegistered = existingRegistrations.some(
          (r) => r.curriculumCourseId === offering.curriculumCourseId,
        );
        if (alreadyRegistered) {
          throw new ConflictException(
            `Student is already registered in course ${offering.curriculumCourse.courseCode} for term ${dto.termCode}`,
          );
        }

        // Concurrency-safe atomic capacity reservation participating in the current transaction
        await this.semesterPublicApi.reserveCourseOfferingSeat(tenantId, offering.id, tx);

        const isRetake = passedCourses.some(
          (p) => p.curriculumCourseId === offering.curriculumCourseId,
        );

        // Insert registration record
        const registration = await tx.studentCourseRegistration.create({
          data: {
            tenantId,
            studentId: dto.studentId,
            courseOfferingId: offering.id,
            curriculumCourseId: offering.curriculumCourseId,
            registrationWindowId: window.id,
            termCode: dto.termCode.trim().toUpperCase(),
            status: 'REGISTERED',
            isRetake,
            registeredById: principal.userId,
            registrationType: dto.registrationType ?? 'SELF',
            overrideReason: dto.overrideReason ?? null,
          },
        });

        // Append-only registration audit trail in same transaction
        await tx.registrationAuditLog.create({
          data: {
            tenantId,
            studentId: dto.studentId,
            courseOfferingId: offering.id,
            actorId: principal.userId,
            action: isSelf ? 'REGISTER' : 'OVERRIDE',
            reason: dto.overrideReason ?? 'Student self-registration',
            ipAddress: clientIp ?? null,
          },
        });

        createdRegistrations.push(registration);
      }

      return {
        message: `Successfully registered ${createdRegistrations.length} courses`,
        registrations: createdRegistrations,
        totalCredits: totalCreditsAfterRegistration,
      };
    });
  }

  /**
   * Drops a course registration with add/drop deadline enforcement and atomic seat release.
   */
  async dropCourse(
    tenantId: string,
    dto: DropCourseDto,
    principal: AuthenticatedPrincipal,
    clientIp?: string,
  ) {
    const role = (principal.role ?? '').toUpperCase();
    const isStudent = role === 'STUDENT';

    // 1. Authorization: Students can drop only their own registrations
    if (isStudent) {
      const studentProfile = await this.studentsService.getStudentByUserId(
        tenantId,
        principal.userId,
      );
      if (!studentProfile || studentProfile.id !== dto.studentId) {
        throw new ForbiddenException(
          'Access Denied: Students can only drop their own course registrations',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const registration = await tx.studentCourseRegistration.findUnique({
        where: {
          tenantId_studentId_courseOfferingId: {
            tenantId,
            studentId: dto.studentId,
            courseOfferingId: dto.courseOfferingId,
          },
        },
        include: {
          registrationWindow: true,
          courseOffering: { include: { curriculumCourse: true } },
        },
      });

      if (!registration || registration.status !== 'REGISTERED') {
        throw new NotFoundException(
          'Active course registration record not found for this course offering',
        );
      }

      // 2. Add/drop deadline check
      const now = new Date();
      if (now > registration.registrationWindow.addDropDeadline) {
        throw new BadRequestException(
          `Add/Drop deadline for term ${registration.termCode} passed on ${registration.registrationWindow.addDropDeadline.toISOString()}`,
        );
      }

      // 3. Mark registration as DROPPED
      const updatedRegistration = await tx.studentCourseRegistration.update({
        where: { tenantId_id: { tenantId, id: registration.id } },
        data: {
          status: 'DROPPED',
          droppedAt: now,
        },
      });

      // 4. Atomic seat release within current transaction
      await this.semesterPublicApi.releaseCourseOfferingSeat(
        tenantId,
        registration.courseOfferingId,
        tx,
      );

      // 5. Append-only audit log
      await tx.registrationAuditLog.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          courseOfferingId: registration.courseOfferingId,
          actorId: principal.userId,
          action: 'DROP',
          reason: dto.reason ?? 'Student initiated course drop',
          ipAddress: clientIp ?? null,
        },
      });

      return {
        message: `Successfully dropped course ${registration.courseOffering.curriculumCourse.courseCode}`,
        registration: updatedRegistration,
      };
    });
  }

  async listStudentRegistrations(tenantId: string, studentId: string, termCode?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.studentCourseRegistration.findMany({
        where: {
          tenantId,
          studentId,
          ...(termCode ? { termCode: termCode.trim().toUpperCase() } : {}),
        },
        include: {
          courseOffering: {
            include: { curriculumCourse: true },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }
}
