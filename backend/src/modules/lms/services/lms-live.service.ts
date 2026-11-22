import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { LmsLiveSessionStatus } from '@prisma/client';
import type {
  CreateLiveSessionDto,
  UpdateLiveSessionDto,
  RecordLiveSessionAttendanceDto,
} from '../dto/live-session.dto.js';
import { validateLmsMeetingUrl } from '../utils/meeting-validator.js';
import { LIVE_SESSION_LINK_WINDOW_MINUTES_BEFORE } from '../lms.constants.js';
import { LmsCourseService } from './lms-course.service.js';

@Injectable()
export class LmsLiveService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
  ) {}

  /**
   * Schedules a live virtual class session.
   * Validates meeting provider URL allowlist.
   */
  async createLiveSession(
    tenantId: string,
    courseId: string,
    dto: CreateLiveSessionDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const course = await tx.lmsCourse.findFirst({
        where: { tenantId, id: courseId },
      });
      if (!course) throw new NotFoundException('Course not found');

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, course, principal);

      const validated = validateLmsMeetingUrl(dto.meetingUrl);

      const startTime = new Date(dto.scheduledStartTime);
      const endTime = new Date(dto.scheduledEndTime);
      if (startTime >= endTime) {
        throw new BadRequestException('Session start time must be before end time');
      }

      const liveSession = await tx.lmsLiveSession.create({
        data: {
          tenantId,
          courseId,
          title: dto.title,
          description: dto.description ?? null,
          provider: validated.provider,
          meetingUrl: validated.url,
          meetingPassword: dto.meetingPassword ?? null,
          scheduledStartTime: startTime,
          scheduledEndTime: endTime,
          status: LmsLiveSessionStatus.SCHEDULED,
          teacherId: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_LIVE_SESSION_CREATED',
        entityType: 'LmsLiveSession',
        entityId: liveSession.id,
      });

      return liveSession;
    });
  }

  /**
   * Retrieves a live session by ID.
   * Redacts meetingUrl and meetingPassword if called by a student or guardian outside the allowed time window.
   */
  async getLiveSession(
    tenantId: string,
    sessionId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.lmsLiveSession.findFirst({
        where: { tenantId, id: sessionId },
        include: { course: true },
      });
      if (!session) throw new NotFoundException('Live session not found');

      let isInstructorOrAdmin =
        principal.role === 'ADMIN' ||
        principal.role === 'SUPER_ADMIN' ||
        Boolean(principal.permissions?.includes('lms.manage'));

      if (principal.role === 'TEACHER' && !isInstructorOrAdmin) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (teacher && teacher.id === session.course.teacherId) {
          isInstructorOrAdmin = true;
        }
      }

      if (!isInstructorOrAdmin) {
        // Must verify enrollment
        await this.assertEnrolledLearner(tx, tenantId, session.course.sectionId, principal);

        // Check time window: 30 minutes before startTime up to endTime
        const now = Date.now();
        const windowStart =
          session.scheduledStartTime.getTime() -
          LIVE_SESSION_LINK_WINDOW_MINUTES_BEFORE * 60 * 1000;
        const windowEnd = session.scheduledEndTime.getTime();

        const isWithinWindow = now >= windowStart && now <= windowEnd;
        if (!isWithinWindow) {
          // Redact meeting link & password
          return {
            ...session,
            meetingUrl: null,
            meetingPassword: null,
            isLinkAvailable: false,
            message:
              'Meeting link will become accessible 30 minutes before the scheduled start time.',
          };
        }

        return {
          ...session,
          isLinkAvailable: true,
        };
      }

      return {
        ...session,
        isLinkAvailable: true,
      };
    });
  }

  /**
   * Records student attendance for an online live session.
   */
  async recordAttendance(
    tenantId: string,
    sessionId: string,
    dto: RecordLiveSessionAttendanceDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.lmsLiveSession.findFirst({
        where: { tenantId, id: sessionId },
        include: { course: true },
      });
      if (!session) throw new NotFoundException('Live session not found');

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, session.course, principal);

      const record = await tx.lmsLiveSessionAttendance.upsert({
        where: {
          tenantId_liveSessionId_studentId: {
            tenantId,
            liveSessionId: sessionId,
            studentId: dto.studentId,
          },
        },
        update: {
          durationMinutes: dto.durationMinutes ?? 0,
        },
        create: {
          tenantId,
          liveSessionId: sessionId,
          studentId: dto.studentId,
          joinedAt: new Date(),
          durationMinutes: dto.durationMinutes ?? 0,
        },
      });

      return record;
    });
  }

  private async assertEnrolledLearner(
    tx: any,
    tenantId: string,
    sectionId: string,
    principal: AuthenticatedPrincipal,
  ) {
    if (principal.role === 'STUDENT') {
      const student = await tx.student.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!student) throw new ForbiddenException('Student profile not found');

      const isEnrolled = await tx.studentEnrollment.findFirst({
        where: { tenantId, studentId: student.id, sectionId, status: 'ACTIVE' },
      });
      if (!isEnrolled) {
        throw new ForbiddenException('You are not enrolled in the section for this session');
      }
    } else if (principal.role === 'GUARDIAN') {
      const guardian = await tx.guardian.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!guardian) throw new ForbiddenException('Guardian profile not found');

      const linkedGuardians = await tx.studentGuardian.findMany({
        where: { tenantId, guardianId: guardian.id },
        select: { studentId: true },
      });
      const studentIds = linkedGuardians.map((sg: any) => sg.studentId);

      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          tenantId,
          studentId: { in: studentIds },
          sectionId,
          status: 'ACTIVE',
        },
      });

      if (!enrollment) {
        throw new ForbiddenException('None of your children are enrolled in this live session');
      }
    } else {
      throw new ForbiddenException('Unauthorized to access live session');
    }
  }
}
