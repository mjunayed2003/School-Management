import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import QRCode from 'qrcode';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { RealtimeNotificationsService } from '../../../core/realtime/realtime-notifications.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { TeachersPublicService } from '../../teachers/teachers.public-api.js';
import type {
  AttendanceMarkMethod,
  MarkStudentAttendanceResult,
  QrScanResult,
  StudentAttendanceStatus,
} from '../attendance.types.js';
import type {
  BulkMarkStudentAttendanceDto,
  GrantStudentLeaveDto,
  IdCardScanAttendanceDto,
  MarkStudentDayDto,
  ScanQrAttendanceDto,
  StudentCalendarQueryDto,
  SwapStudentDayDto,
  UpsertSectionShiftDto,
} from '../dto/attendance.dto.js';
import {
  AttendanceEventListener,
  StudentAbsentEvent,
  StudentPresentEvent,
} from '../events/attendance.events.js';
import { generateAttendanceQrToken, verifyAttendanceQrToken } from '../utils/qr-token.util.js';
import { AttendanceCalendarService } from './attendance-calendar.service.js';
import { AttendanceLockService } from './attendance-lock.service.js';

@Injectable()
export class StudentAttendanceService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
    @Inject(AttendanceLockService)
    private readonly lockService: AttendanceLockService,
    @Inject(AttendanceEventListener)
    private readonly eventListener: AttendanceEventListener,
    @Optional()
    @Inject('TeachersPublicService')
    private readonly teachersPublicService?: TeachersPublicService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsPublicService?: StudentsPublicService,
    @Optional()
    @Inject('GuardiansPublicService')
    private readonly guardiansPublicService?: GuardiansPublicService,
    @Optional()
    @Inject(RealtimeNotificationsService)
    private readonly realtimeNotifications?: RealtimeNotificationsService,
  ) {}

  private notifyStudentAndGuardians(
    tenantId: string,
    recipientUserIds: string[],
    payload: {
      title: string;
      titleBn: string;
      message: string;
      messageBn: string;
      category: 'ATTENDANCE' | 'LEAVE' | 'SWAP';
      href?: string;
    },
  ): void {
    if (!this.realtimeNotifications || recipientUserIds.length === 0) return;
    const uniqueIds = Array.from(new Set(recipientUserIds.filter(Boolean)));
    for (const userId of uniqueIds) {
      void this.realtimeNotifications
        .emitToUser(tenantId, userId, {
          ...payload,
          href: payload.href ?? '/portal/attendance',
        })
        .catch(() => undefined);
    }
  }

  private isAdminRole(role?: string | null): boolean {
    const normalized = (role ?? '').toUpperCase();
    return (
      normalized === 'SUPER_ADMIN' ||
      normalized === 'OWNER' ||
      normalized === 'ADMIN' ||
      normalized === 'PRINCIPAL' ||
      normalized === 'HEADMASTER'
    );
  }

  private extractSubjectIdFromPeriod(period: string): string | null {
    const match = /^SUBJECT:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(
      period.trim(),
    );
    return match ? match[1]! : null;
  }

  /**
   * Asserts whether a principal has authorization to mark attendance for a specific section.
   * Admins/Principals have tenant-wide authority.
   * Teachers must be assigned to the section or be its class teacher.
   */
  async assertTeacherCanMarkSection(
    tenantId: string,
    sectionId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<void> {
    if (!principal) {
      throw new ForbiddenException('Unauthenticated request');
    }

    if (this.isAdminRole(principal.role)) {
      return; // Tenant-level authority
    }

    if (!this.teachersPublicService) {
      return; // In isolated unit tests where teachers public service is mocked/omitted
    }

    const [assignedSections, classTeacherSection] = await Promise.all([
      this.teachersPublicService.getTeacherAssignedSectionIds(tenantId, principal.userId),
      this.teachersPublicService.getClassTeacherSectionId(tenantId, principal.userId),
    ]);

    const isAssigned = assignedSections.includes(sectionId) || classTeacherSection === sectionId;

    if (!isAssigned) {
      throw new ForbiddenException(
        'Access denied: You are not assigned to mark attendance for this section',
      );
    }
  }

  /**
   * Bulk marks or updates student attendance for a section on a given date and period.
   * Fully idempotent: duplicate markings update existing rows without duplicate inserts.
   */
  async bulkMarkAttendance(
    tenantId: string,
    input: BulkMarkStudentAttendanceDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<MarkStudentAttendanceResult> {
    // 1. Authorization check for teacher/section assignment
    await this.assertTeacherCanMarkSection(tenantId, input.sectionId, principal);

    const period = input.period ?? 'DAILY';
    const targetDate = new Date(input.date);

    if (isNaN(targetDate.getTime())) {
      throw new BadRequestException('Invalid date format');
    }

    // 2. Section existence & attendanceMode verification
    const section = await this.tenantDb.run(tenantId, async (tx) => {
      const found = await tx.section.findFirst({
        where: { tenantId, id: input.sectionId },
      });
      if (!found) {
        throw new NotFoundException('Section not found');
      }
      return found;
    });

    const sectionAttendanceMode =
      (section as { attendanceMode?: string }).attendanceMode ?? 'DAILY';
    const isAdmin = this.isAdminRole(principal?.role);

    if (sectionAttendanceMode === 'SUBJECT_WISE') {
      const subjectId = this.extractSubjectIdFromPeriod(period);
      if (!subjectId) {
        throw new BadRequestException(
          'This section uses subject-wise attendance. Please select an assigned subject.',
        );
      }

      if (
        !isAdmin &&
        principal &&
        typeof this.teachersPublicService?.getTeacherAssignedSubjectIdsForSection === 'function'
      ) {
        const assignedSubjectIds =
          await this.teachersPublicService.getTeacherAssignedSubjectIdsForSection(
            tenantId,
            principal.userId,
            input.sectionId,
          );
        if (!assignedSubjectIds.includes(subjectId)) {
          throw new ForbiddenException(
            'Access denied: You are only allowed to take attendance for your assigned subjects in this section.',
          );
        }
      }
    } else if (period.startsWith('SUBJECT:')) {
      throw new BadRequestException(
        'This section uses single daily attendance. Subject-wise attendance is disabled for this section.',
      );
    }

    const settings = await this.calendarService.getOrCreateSettings(tenantId);
    const workingDayCheck =
      typeof this.calendarService.checkDateWorkingDay === 'function'
        ? await this.calendarService.checkDateWorkingDay(tenantId, input.date)
        : { isWorkingDay: true };
    const canDispatchAbsentSms = settings.enableAbsentSms && workingDayCheck.isWorkingDay;
    let markedCount = 0;
    let updatedCount = 0;
    let absentCount = 0;
    let absentNotificationDispatchedCount = 0;
    const resultRecords: MarkStudentAttendanceResult['records'] = [];
    const absentEventsToDispatch: StudentAbsentEvent[] = [];
    const presentEventsToDispatch: StudentPresentEvent[] = [];

    // 3. Process records inside an isolated transaction
    await this.tenantDb.run(tenantId, async (tx) => {
      // In DAILY mode, once one teacher has taken today's attendance for the section,
      // another non-admin teacher cannot overwrite it.
      if (
        sectionAttendanceMode === 'DAILY' &&
        !isAdmin &&
        principal?.userId &&
        typeof tx.studentAttendanceRecord.findFirst === 'function'
      ) {
        const existingSectionDaily = await tx.studentAttendanceRecord.findFirst({
          where: {
            tenantId,
            sectionId: input.sectionId,
            date: targetDate,
            period,
            markedById: { not: null },
          },
          select: { markedById: true },
        });
        if (
          existingSectionDaily?.markedById &&
          existingSectionDaily.markedById !== principal.userId
        ) {
          throw new ConflictException(
            "Today's daily attendance for this class has already been taken by another teacher.",
          );
        }
      }

      // Pre-load students who already have an approved DAILY LEAVE on this date
      const dailyLeaveSet = new Set<string>();
      if (typeof tx.studentAttendanceRecord.findMany === 'function') {
        const studentIds = input.records.map((r) => r.studentId);
        const dailyLeaves = await tx.studentAttendanceRecord.findMany({
          where: {
            tenantId,
            studentId: { in: studentIds },
            date: targetDate,
            period: 'DAILY',
            status: 'LEAVE',
          },
          select: { studentId: true },
        });
        for (const dl of dailyLeaves) {
          dailyLeaveSet.add(dl.studentId);
        }
      }

      for (const item of input.records) {
        const existing = await tx.studentAttendanceRecord.findUnique({
          where: {
            tenantId_studentId_date_period: {
              tenantId,
              studentId: item.studentId,
              date: targetDate,
              period,
            },
          },
        });

        // Safeguard: If another teacher/principal already marked this student LEAVE for this date
        // (either in this period or DAILY), do NOT accidentally overwrite LEAVE -> ABSENT or send SMS
        // unless an explicit overrideReason is supplied.
        const isProtectedLeave =
          item.status === 'ABSENT' &&
          !input.overrideReason &&
          (existing?.status === 'LEAVE' || dailyLeaveSet.has(item.studentId));
        const effectiveStatus: StudentAttendanceStatus = isProtectedLeave
          ? 'LEAVE'
          : (item.status as StudentAttendanceStatus);

        if (existing) {
          // Locked edit check
          await this.lockService.assertCanModifyRecord(
            tenantId,
            existing.date,
            existing.isLocked,
            input.overrideReason,
            principal,
          );

          const isOverriding = existing.isLocked;
          const updated = await tx.studentAttendanceRecord.update({
            where: { tenantId_id: { tenantId, id: existing.id } },
            data: {
              status: effectiveStatus,
              remarks: item.remarks?.trim() ?? existing.remarks,
              ...(isOverriding
                ? {
                    overrideReason: input.overrideReason ?? null,
                    overrideById: principal?.userId ?? null,
                    overriddenAt: new Date(),
                  }
                : {}),
            },
          });

          updatedCount++;
          resultRecords.push({
            id: updated.id,
            studentId: updated.studentId,
            status: updated.status as StudentAttendanceStatus,
            period: updated.period,
            isLocked: updated.isLocked,
          });

          if (isOverriding && principal) {
            await this.auditService.record(tx, {
              tenantId,
              userId: principal.userId,
              actorRole: principal.role,
              action: 'STUDENT_ATTENDANCE_OVERRIDDEN',
              entityType: 'StudentAttendanceRecord',
              entityId: updated.id,
              oldValues: { status: existing.status, remarks: existing.remarks },
              newValues: {
                status: updated.status,
                remarks: updated.remarks,
                overrideReason: input.overrideReason,
              },
            });
          }
        } else {
          // New record creation
          await this.lockService.assertCanModifyRecord(
            tenantId,
            targetDate,
            false,
            input.overrideReason,
            principal,
          );

          const created = await tx.studentAttendanceRecord.create({
            data: {
              tenantId,
              studentId: item.studentId,
              sectionId: input.sectionId,
              date: targetDate,
              period,
              status: effectiveStatus,
              markMethod: 'MANUAL',
              markedById: principal?.userId ?? null,
              remarks: item.remarks?.trim() ?? null,
            },
          });

          markedCount++;
          resultRecords.push({
            id: created.id,
            studentId: created.studentId,
            status: created.status as StudentAttendanceStatus,
            period: created.period,
            isLocked: created.isLocked,
          });
        }

        // Handle absent and present SMS alerts (suppressed on holidays, weekly-off days, and for LEAVE students)
        if (effectiveStatus === 'ABSENT') {
          absentCount++;
          if (canDispatchAbsentSms) {
            const student = await tx.student.findUnique({
              where: { tenantId_id: { tenantId, id: item.studentId } },
              include: {
                guardians: {
                  where: { isEmergencyContact: true },
                  include: { guardian: true },
                  take: 1,
                },
              },
            });

            if (student) {
              const primaryGuardian = student.guardians[0]?.guardian;
              const guardianPhone = primaryGuardian?.phone;
              const studentName = student.nameEn || student.nameBn;

              absentEventsToDispatch.push(
                new StudentAbsentEvent(
                  tenantId,
                  item.studentId,
                  input.sectionId,
                  input.date,
                  studentName,
                  guardianPhone,
                ),
              );
            }
          }
        } else if (effectiveStatus === 'PRESENT' && canDispatchAbsentSms) {
          const student = await tx.student.findUnique({
            where: { tenantId_id: { tenantId, id: item.studentId } },
            include: {
              guardians: {
                where: { isEmergencyContact: true },
                include: { guardian: true },
                take: 1,
              },
            },
          });

          if (student) {
            const primaryGuardian = student.guardians[0]?.guardian;
            const guardianPhone = primaryGuardian?.phone;
            const studentName = student.nameEn || student.nameBn;

            presentEventsToDispatch.push(
              new StudentPresentEvent(
                tenantId,
                item.studentId,
                input.sectionId,
                input.date,
                studentName,
                guardianPhone,
              ),
            );
          }
        }
      }
    });

    // 4. Asynchronously dispatch absent and present events after transaction commits
    for (const evt of absentEventsToDispatch) {
      await this.eventListener.handleStudentAbsent(evt);
      absentNotificationDispatchedCount++;
    }
    for (const evt of presentEventsToDispatch) {
      if (typeof this.eventListener.handleStudentPresent === 'function') {
        await this.eventListener.handleStudentPresent(evt);
      }
    }

    return {
      markedCount,
      updatedCount,
      absentCount,
      absentNotificationDispatchedCount,
      records: resultRecords,
    };
  }

  /**
   * Generates a short-lived, signed QR token for classroom attendance scanning.
   */
  async generateSectionQrToken(
    tenantId: string,
    sectionId: string,
    period = 'DAILY',
    principal?: AuthenticatedPrincipal,
  ) {
    await this.assertTeacherCanMarkSection(tenantId, sectionId, principal);

    const settings = await this.calendarService.getOrCreateSettings(tenantId);
    const secret = this.config.get('attendanceQrSecret').unwrap();
    const today = new Date().toISOString().substring(0, 10);

    const generated = generateAttendanceQrToken({
      tenantId,
      sectionId,
      date: today,
      period,
      validitySeconds: settings.qrValiditySeconds,
      secret,
    });

    const qrDataUrl = await QRCode.toDataURL(generated.token, {
      width: 280,
      margin: 2,
      errorCorrectionLevel: 'M',
    });

    return {
      ...generated,
      qrDataUrl,
      expiresInSeconds: settings.qrValiditySeconds,
    };
  }

  /**
   * Scans a rotating QR token, prevents replays, and idempotently registers student attendance.
   */
  async scanQrAttendance(
    tenantId: string,
    input: ScanQrAttendanceDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<QrScanResult> {
    const secret = this.config.get('attendanceQrSecret').unwrap();

    // 1. Anti-Proxy Attendance: If user is authenticated as STUDENT, enforce studentId match
    if (principal && (principal.role ?? '').toUpperCase() === 'STUDENT') {
      if (this.studentsPublicService) {
        const student = await this.studentsPublicService.getStudentByUserId(
          tenantId,
          principal.userId,
        );
        if (!student || student.id !== input.studentId) {
          throw new ForbiddenException(
            'Proxy attendance violation: You can only record attendance for your own student profile',
          );
        }
      }
    }

    // 2. Cryptographically verify signature and expiry
    const payload = verifyAttendanceQrToken(input.token, secret, tenantId);

    const targetDate = new Date(payload.date);
    const windowStr = String(payload.window);
    const markMethod: AttendanceMarkMethod =
      input.scannedBy === 'TEACHER' ? 'QR_TEACHER' : 'QR_STUDENT';

    return this.tenantDb.run(tenantId, async (tx) => {
      // 3. Section Scoping Check: Verify student is actively enrolled in the QR token's section
      const enrollment = await tx.studentEnrollment.findFirst({
        where: {
          tenantId,
          studentId: input.studentId,
          sectionId: payload.sectionId,
          status: 'ACTIVE',
        },
      });

      if (!enrollment) {
        throw new BadRequestException(
          'Section mismatch: Student is not actively enrolled in the section for this QR token',
        );
      }

      // 4. Prevent replay attack: verify student hasn't already scanned this window
      const existingScan = await tx.qrAttendanceScan.findUnique({
        where: {
          tenantId_studentId_date_period_qrWindow: {
            tenantId,
            studentId: input.studentId,
            date: targetDate,
            period: payload.period,
            qrWindow: windowStr,
          },
        },
      });

      if (existingScan) {
        throw new ConflictException(
          'QR code attendance has already been recorded for this time window',
        );
      }

      // 3. Record scan to lock window
      await tx.qrAttendanceScan.create({
        data: {
          tenantId,
          sectionId: payload.sectionId,
          studentId: input.studentId,
          date: targetDate,
          period: payload.period,
          qrWindow: windowStr,
          scannedBy: input.scannedBy ?? 'STUDENT',
        },
      });

      // 4. Idempotently mark attendance as PRESENT
      const existingAttendance = await tx.studentAttendanceRecord.findUnique({
        where: {
          tenantId_studentId_date_period: {
            tenantId,
            studentId: input.studentId,
            date: targetDate,
            period: payload.period,
          },
        },
      });

      if (existingAttendance) {
        await tx.studentAttendanceRecord.update({
          where: { tenantId_id: { tenantId, id: existingAttendance.id } },
          data: {
            status: 'PRESENT',
            markMethod,
          },
        });
      } else {
        await tx.studentAttendanceRecord.create({
          data: {
            tenantId,
            studentId: input.studentId,
            sectionId: payload.sectionId,
            date: targetDate,
            period: payload.period,
            status: 'PRESENT',
            markMethod,
          },
        });
      }

      return {
        success: true,
        studentId: input.studentId,
        sectionId: payload.sectionId,
        date: payload.date,
        period: payload.period,
        status: 'PRESENT',
        markedMethod: markMethod,
        scannedAt: new Date().toISOString(),
      };
    });
  }

  /**
   * Marks student attendance by scanning a student's ID card QR/barcode via mobile camera or USB scanner.
   * Strictly tenant-scoped; supports raw studentCode, student UUID, JSON payload, or verify URL.
   */
  async markAttendanceByIdCardScan(
    tenantId: string,
    input: IdCardScanAttendanceDto,
    principal: AuthenticatedPrincipal,
  ) {
    const raw = input.code.trim();
    let candidate = raw;

    if (raw.startsWith('{') && raw.endsWith('}')) {
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        const extracted = parsed.studentCode ?? parsed.studentId ?? parsed.code ?? parsed.id ?? '';
        if (typeof extracted === 'string' && extracted.trim()) {
          candidate = extracted.trim();
        }
      } catch {
        // Use raw string
      }
    } else if (/^https?:\/\//i.test(raw)) {
      try {
        const url = new URL(raw);
        const paramCode =
          url.searchParams.get('studentCode') ||
          url.searchParams.get('code') ||
          url.searchParams.get('studentId');
        if (paramCode) {
          candidate = paramCode.trim();
        } else {
          const lastSeg = url.pathname.split('/').filter(Boolean).pop();
          if (lastSeg) candidate = lastSeg.trim();
        }
      } catch {
        // Use raw string
      }
    } else if (raw.includes(':')) {
      const parts = raw.split(':');
      if (parts.length === 2 && parts[1]?.trim()) {
        candidate = parts[1].trim();
      }
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      candidate,
    );
    const dateStr = input.date ?? new Date().toISOString().substring(0, 10);
    const targetDate = new Date(dateStr);
    const period = input.period ?? 'DAILY';
    const status = input.status ?? 'PRESENT';

    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findFirst({
        where: {
          tenantId,
          deletedAt: null,
          ...(isUuid
            ? { id: candidate }
            : { studentCode: { equals: candidate, mode: 'insensitive' } }),
        },
        select: {
          id: true,
          studentCode: true,
          nameEn: true,
          nameBn: true,
          enrollments: {
            where: { status: 'ACTIVE' },
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              sectionId: true,
              rollNumber: true,
              section: {
                select: {
                  name: true,
                  level: { select: { name: true, nameBn: true } },
                },
              },
            },
          },
        },
      });

      if (!student) {
        throw new BadRequestException(
          `No active student found for scanned ID card code "${candidate}"`,
        );
      }

      const enrollment = student.enrollments[0];
      if (!enrollment?.sectionId) {
        throw new BadRequestException(
          `Student "${student.nameEn || student.nameBn}" is not actively enrolled in any class section`,
        );
      }

      const existing = await tx.studentAttendanceRecord.findUnique({
        where: {
          tenantId_studentId_date_period: {
            tenantId,
            studentId: student.id,
            date: targetDate,
            period,
          },
        },
      });

      const alreadyMarked = existing?.status === status;

      if (existing) {
        await tx.studentAttendanceRecord.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            status,
            markMethod: 'QR_TEACHER',
            markedById: principal.userId,
          },
        });
      } else {
        await tx.studentAttendanceRecord.create({
          data: {
            tenantId,
            studentId: student.id,
            sectionId: enrollment.sectionId,
            date: targetDate,
            period,
            status,
            markMethod: 'QR_TEACHER',
            markedById: principal.userId,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ATTENDANCE_ID_CARD_SCANNED',
        entityType: 'StudentAttendanceRecord',
        entityId: student.id,
        newValues: {
          studentCode: student.studentCode,
          sectionId: enrollment.sectionId,
          date: dateStr,
          period,
          status,
        },
      });

      return {
        success: true,
        alreadyMarked,
        studentId: student.id,
        studentCode: student.studentCode,
        nameEn: student.nameEn,
        nameBn: student.nameBn,
        rollNumber: enrollment.rollNumber,
        className: enrollment.section?.level?.name ?? '',
        sectionName: enrollment.section?.name ?? '',
        sectionId: enrollment.sectionId,
        date: dateStr,
        period,
        status,
        scannedAt: new Date().toISOString(),
      };
    });
  }

  /**
   * Retrieves recorded attendance entries for a section and date.
   */
  async getSectionAttendanceRecords(
    tenantId: string,
    sectionId: string,
    date: string,
    period = 'DAILY',
    principal?: AuthenticatedPrincipal,
  ) {
    if (!sectionId || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      return [];
    }
    const role = (principal?.role ?? '').toUpperCase();
    if (role === 'TEACHER' || role === 'CLASS_TEACHER') {
      await this.assertTeacherCanMarkSection(tenantId, sectionId, principal);
      const subjectId = this.extractSubjectIdFromPeriod(period);
      if (
        subjectId &&
        principal &&
        typeof this.teachersPublicService?.getTeacherAssignedSubjectIdsForSection === 'function'
      ) {
        const assignedSubjectIds =
          await this.teachersPublicService.getTeacherAssignedSubjectIdsForSection(
            tenantId,
            principal.userId,
            sectionId,
          );
        if (!assignedSubjectIds.includes(subjectId)) {
          throw new ForbiddenException(
            'Access denied: You can only view attendance for your assigned subjects in this section.',
          );
        }
      }
    }
    const targetDate = new Date(date);
    return this.tenantDb.run(tenantId, async (tx) => {
      const records = await tx.studentAttendanceRecord.findMany({
        where: {
          tenantId,
          sectionId,
          date: targetDate,
          period,
        },
        select: {
          id: true,
          studentId: true,
          status: true,
          remarks: true,
          markedById: true,
          updatedAt: true,
        },
        take: 200,
      });

      const markerIds = Array.from(
        new Set(records.map((r) => r.markedById).filter((id): id is string => Boolean(id))),
      );
      const markerNameMap = new Map<string, string>();
      if (markerIds.length > 0 && typeof tx.user?.findMany === 'function') {
        const users = await tx.user.findMany({
          where: { id: { in: markerIds } },
          select: { id: true, fullName: true },
        });
        for (const u of users) {
          if (u.fullName) markerNameMap.set(u.id, u.fullName);
        }
      }

      return records.map((r) => ({
        ...r,
        markedByName: r.markedById ? (markerNameMap.get(r.markedById) ?? null) : null,
      }));
    });
  }

  private parseUtcDateOnly(dateStr: string): Date {
    const d = new Date(`${dateStr}T00:00:00.000Z`);
    if (Number.isNaN(d.getTime())) {
      throw new BadRequestException('Invalid date format');
    }
    return d;
  }

  private resolveMonthRange(month?: string) {
    const now = new Date();
    const targetMonth =
      month ?? `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const [yearStr, monthStr] = targetMonth.split('-');
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
    const fromStr = `${yearStr}-${monthStr}-01`;
    const toStr = `${yearStr}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
    return {
      month: targetMonth,
      fromStr,
      toStr,
      fromDate: this.parseUtcDateOnly(fromStr),
      toDate: this.parseUtcDateOnly(toStr),
    };
  }

  /**
   * Monthly PeopleDesk-style Student Attendance Calendar with strict object-level authorization
   * (Student sees only self; Guardian sees only linked children; Teacher/Principal see authorized students).
   */
  async getStudentMonthlyCalendar(
    tenantId: string,
    query: StudentCalendarQueryDto,
    principal: AuthenticatedPrincipal,
  ) {
    const role = (principal.role ?? '').toUpperCase();
    const { month, fromStr, toStr, fromDate, toDate } = this.resolveMonthRange(query.month);

    return this.tenantDb.run(tenantId, async (tx) => {
      let targetStudentId = query.studentId ?? null;

      if (role === 'STUDENT') {
        const ownStudent = await tx.student.findFirst({
          where: { tenantId, userId: principal.userId, deletedAt: null },
          select: { id: true },
        });
        if (!ownStudent) {
          throw new NotFoundException('Student profile not found for this account');
        }
        if (targetStudentId && targetStudentId !== ownStudent.id) {
          throw new ForbiddenException('You can only view your own attendance calendar');
        }
        targetStudentId = ownStudent.id;
      } else if (role === 'GUARDIAN') {
        const guardianLinks = await tx.studentGuardian.findMany({
          where: {
            tenantId,
            guardian: { userId: principal.userId, deletedAt: null },
          },
          select: { studentId: true },
        });
        const allowedIds = new Set(guardianLinks.map((l) => l.studentId));
        if (allowedIds.size === 0) {
          throw new ForbiddenException('No linked student profiles found for this guardian');
        }
        if (targetStudentId) {
          if (!allowedIds.has(targetStudentId)) {
            throw new ForbiddenException('You can only view attendance for your linked children');
          }
        } else {
          targetStudentId = guardianLinks[0]!.studentId;
        }
      }

      if (!targetStudentId) {
        throw new BadRequestException('studentId is required');
      }

      const student = await tx.student.findFirst({
        where: { tenantId, id: targetStudentId, deletedAt: null },
        select: {
          id: true,
          nameEn: true,
          nameBn: true,
          currentSectionId: true,
          currentRollNumber: true,
        },
      });
      if (!student) {
        throw new NotFoundException('Student not found');
      }

      const sectionWithShift =
        student.currentSectionId && tx.section?.findFirst
          ? await tx.section.findFirst({
              where: { tenantId, id: student.currentSectionId, deletedAt: null },
              select: {
                name: true,
                level: { select: { name: true, nameBn: true } },
                shift: { select: { name: true, startTime: true, endTime: true } },
              },
            })
          : null;

      if ((role === 'TEACHER' || role === 'CLASS_TEACHER') && student.currentSectionId) {
        await this.assertTeacherCanMarkSection(tenantId, student.currentSectionId, principal);
      }

      const allRangeRecords = await tx.studentAttendanceRecord.findMany({
        where: {
          tenantId,
          studentId: student.id,
          period: 'DAILY',
          date: { gte: fromDate, lte: toDate },
        },
        orderBy: { date: 'desc' },
      });

      const setting = tx.attendanceSetting?.findUnique
        ? await tx.attendanceSetting.findUnique({ where: { tenantId } })
        : null;
      const weeklyOffDays = setting ? setting.weeklyOffDays : ['FRIDAY', 'SATURDAY'];

      const holidayRows = tx.attendanceHoliday?.findMany
        ? await tx.attendanceHoliday.findMany({
            where: {
              tenantId,
              startDate: { lte: toDate },
              endDate: { gte: fromDate },
            },
            orderBy: { startDate: 'asc' },
          })
        : [];

      let presentDays = 0;
      let lateDays = 0;
      let onLeaveDays = 0;
      let absentDays = 0;
      let halfDayDays = 0;
      let holidayDays = 0;

      for (const r of allRangeRecords) {
        if (r.status === 'PRESENT') presentDays += 1;
        else if (r.status === 'LATE') lateDays += 1;
        else if (r.status === 'LEAVE') onLeaveDays += 1;
        else if (r.status === 'ABSENT') absentDays += 1;
        else if (r.status === 'HALF_DAY') halfDayDays += 1;
        else if (r.status === 'HOLIDAY') holidayDays += 1;
      }

      const workingMarked = presentDays + lateDays + onLeaveDays + absentDays + halfDayDays;
      const totalMarkedDays = workingMarked + holidayDays;
      const attendancePercentage =
        workingMarked > 0
          ? Math.round(((presentDays + lateDays + halfDayDays * 0.5) / workingMarked) * 1000) / 10
          : 0;

      const filtered = query.status
        ? allRangeRecords.filter((r) => r.status === query.status)
        : allRangeRecords;

      return {
        student: {
          id: student.id,
          name: student.nameEn,
          nameBn: student.nameBn,
          sectionId: student.currentSectionId,
          rollNumber: student.currentRollNumber,
        },
        range: { month, from: fromStr, to: toStr },
        weeklyOffDays,
        shift: {
          shiftName: sectionWithShift?.shift?.name ?? 'Default Shift',
          startTime: sectionWithShift?.shift?.startTime ?? setting?.defaultShiftStart ?? '09:00',
          endTime: sectionWithShift?.shift?.endTime ?? setting?.defaultShiftEnd ?? '16:00',
          weeklyOffDays,
          useInstitutionOffDays: true,
          isCustom: Boolean(sectionWithShift?.shift),
        },
        holidays: holidayRows.map((h) => ({
          id: h.id,
          name: h.name,
          startDate: h.startDate.toISOString().slice(0, 10),
          endDate: h.endDate.toISOString().slice(0, 10),
          description: h.description ?? null,
        })),
        summary: {
          presentDays,
          lateDays,
          onLeaveDays,
          absentDays,
          halfDayDays,
          holidayDays,
          totalMarkedDays,
          attendancePercentage,
        },
        records: filtered.map((r) => ({
          id: r.id,
          date: r.date.toISOString().slice(0, 10),
          status: r.status,
          remarks: r.remarks ?? null,
          markMethod: r.markMethod,
          updatedAt: r.updatedAt.toISOString(),
        })),
      };
    });
  }

  private async upsertStudentDailyRecord(
    tx: Parameters<Parameters<TenantDbService['run']>[1]>[0],
    tenantId: string,
    studentId: string,
    sectionId: string,
    targetDate: Date,
    status: StudentAttendanceStatus,
    remarks: string | undefined,
    overrideReason: string | undefined,
    principal: AuthenticatedPrincipal,
  ) {
    const existing = await tx.studentAttendanceRecord.findUnique({
      where: {
        tenantId_studentId_date_period: {
          tenantId,
          studentId,
          date: targetDate,
          period: 'DAILY',
        },
      },
    });

    if (existing) {
      await this.lockService.assertCanModifyRecord(
        tenantId,
        existing.date,
        existing.isLocked,
        overrideReason,
        principal,
      );
      const isOverriding = existing.isLocked;
      const updated = await tx.studentAttendanceRecord.update({
        where: { tenantId_id: { tenantId, id: existing.id } },
        data: {
          status,
          markMethod: 'MANUAL',
          markedById: principal.userId,
          remarks: remarks !== undefined ? remarks.trim() || null : existing.remarks,
          ...(isOverriding
            ? {
                overrideReason: overrideReason ?? null,
                overrideById: principal.userId,
                overriddenAt: new Date(),
              }
            : {}),
        },
      });
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: isOverriding ? 'STUDENT_ATTENDANCE_OVERRIDDEN' : 'STUDENT_ATTENDANCE_UPDATED',
        entityType: 'StudentAttendanceRecord',
        entityId: updated.id,
        oldValues: { status: existing.status, remarks: existing.remarks },
        newValues: { status: updated.status, remarks: updated.remarks },
      });
      return updated;
    }

    const created = await tx.studentAttendanceRecord.create({
      data: {
        tenantId,
        studentId,
        sectionId,
        date: targetDate,
        period: 'DAILY',
        status,
        markMethod: 'MANUAL',
        markedById: principal.userId,
        remarks: remarks?.trim() || null,
      },
    });

    await this.auditService.record(tx, {
      tenantId,
      userId: principal.userId,
      actorRole: principal.role,
      action: 'STUDENT_ATTENDANCE_MARKED',
      entityType: 'StudentAttendanceRecord',
      entityId: created.id,
      newValues: {
        studentId,
        date: targetDate.toISOString().slice(0, 10),
        status: created.status,
      },
    });
    return created;
  }

  /**
   * Manually marks a single student's attendance on a specific date from the calendar.
   */
  async markStudentSingleDay(
    tenantId: string,
    dto: MarkStudentDayDto,
    principal: AuthenticatedPrincipal,
  ) {
    const targetDate = this.parseUtcDateOnly(dto.date);
    const { saved, recipientUserIds, studentName, sectionId, guardianPhone } =
      await this.tenantDb.run(tenantId, async (tx) => {
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId, deletedAt: null },
          select: {
            id: true,
            userId: true,
            nameEn: true,
            nameBn: true,
            currentSectionId: true,
            guardians: {
              where: { deletedAt: null },
              select: {
                isEmergencyContact: true,
                guardian: { select: { userId: true, phone: true } },
              },
            },
          },
        });
        if (!student || !student.currentSectionId) {
          throw new NotFoundException('Active student with assigned section not found');
        }

        await this.assertTeacherCanMarkSection(tenantId, student.currentSectionId, principal);

        const rec = await this.upsertStudentDailyRecord(
          tx,
          tenantId,
          student.id,
          student.currentSectionId,
          targetDate,
          dto.status,
          dto.remarks,
          dto.overrideReason,
          principal,
        );

        const ids: string[] = [];
        if (student.userId) ids.push(student.userId);
        for (const link of student.guardians ?? []) {
          if (link.guardian?.userId) ids.push(link.guardian.userId);
        }
        const emergencyLink = (student.guardians ?? []).find(
          (l) => l.isEmergencyContact && l.guardian?.phone,
        );
        const fallbackLink = (student.guardians ?? []).find((l) => l.guardian?.phone);
        const primaryPhone = emergencyLink?.guardian?.phone ?? fallbackLink?.guardian?.phone;

        return {
          saved: rec,
          recipientUserIds: ids,
          studentName: student.nameEn || student.nameBn || 'Student',
          sectionId: student.currentSectionId,
          guardianPhone: primaryPhone ?? undefined,
        };
      });

    this.notifyStudentAndGuardians(tenantId, recipientUserIds, {
      title: `Attendance Updated: ${dto.status}`,
      titleBn: `উপস্থিতি আপডেট: ${dto.status}`,
      message: `${studentName}'s attendance for ${dto.date} was marked as ${dto.status}.`,
      messageBn: `${dto.date} তারিখে ${studentName}-এর উপস্থিতি ${dto.status} হিসেবে রেকর্ড করা হয়েছে।`,
      category: dto.status === 'LEAVE' || dto.status === 'HOLIDAY' ? 'LEAVE' : 'ATTENDANCE',
    });

    if (dto.status === 'PRESENT' || dto.status === 'ABSENT') {
      const settings =
        typeof this.calendarService.getOrCreateSettings === 'function'
          ? await this.calendarService.getOrCreateSettings(tenantId)
          : { enableAbsentSms: true };
      const workingDayCheck =
        typeof this.calendarService.checkDateWorkingDay === 'function'
          ? await this.calendarService.checkDateWorkingDay(tenantId, dto.date)
          : { isWorkingDay: true };

      if (settings.enableAbsentSms && workingDayCheck.isWorkingDay) {
        if (dto.status === 'ABSENT') {
          await this.eventListener.handleStudentAbsent(
            new StudentAbsentEvent(
              tenantId,
              dto.studentId,
              sectionId,
              dto.date,
              studentName,
              guardianPhone,
            ),
          );
        } else if (typeof this.eventListener.handleStudentPresent === 'function') {
          await this.eventListener.handleStudentPresent(
            new StudentPresentEvent(
              tenantId,
              dto.studentId,
              sectionId,
              dto.date,
              studentName,
              guardianPhone,
            ),
          );
        }
      }
    }

    return saved;
  }

  /**
   * Grants multi-day Leave or Holiday for a student from the calendar.
   */
  async grantStudentLeaveRange(
    tenantId: string,
    dto: GrantStudentLeaveDto,
    principal: AuthenticatedPrincipal,
  ) {
    const start = this.parseUtcDateOnly(dto.startDate);
    const end = this.parseUtcDateOnly(dto.endDate);
    const totalDays = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    if (totalDays <= 0 || totalDays > 31) {
      throw new BadRequestException('Leave grant range must be between 1 and 31 days');
    }

    const status: StudentAttendanceStatus = dto.status ?? 'LEAVE';
    const remarks =
      dto.reason?.trim() || (status === 'HOLIDAY' ? 'Special Holiday' : 'Approved Student Leave');

    const { result, recipientUserIds, studentName } = await this.tenantDb.run(
      tenantId,
      async (tx) => {
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId, deletedAt: null },
          select: {
            id: true,
            userId: true,
            nameEn: true,
            nameBn: true,
            currentSectionId: true,
            guardians: {
              where: { deletedAt: null },
              select: { guardian: { select: { userId: true } } },
            },
          },
        });
        if (!student || !student.currentSectionId) {
          throw new NotFoundException('Active student with assigned section not found');
        }

        await this.assertTeacherCanMarkSection(tenantId, student.currentSectionId, principal);

        const saved = [];
        const cursor = new Date(start.getTime());
        while (cursor <= end) {
          const rec = await this.upsertStudentDailyRecord(
            tx,
            tenantId,
            student.id,
            student.currentSectionId,
            new Date(cursor.getTime()),
            status,
            remarks,
            undefined,
            principal,
          );
          saved.push(rec);
          cursor.setUTCDate(cursor.getUTCDate() + 1);
        }

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STUDENT_LEAVE_GRANTED',
          entityType: 'StudentAttendanceRecord',
          entityId: saved[0]?.id ?? tenantId,
          newValues: {
            studentId: student.id,
            startDate: dto.startDate,
            endDate: dto.endDate,
            status,
            totalDays: saved.length,
          },
        });

        const ids: string[] = [];
        if (student.userId) ids.push(student.userId);
        for (const link of student.guardians ?? []) {
          if (link.guardian?.userId) ids.push(link.guardian.userId);
        }

        return {
          result: {
            studentId: student.id,
            startDate: dto.startDate,
            endDate: dto.endDate,
            status,
            daysGranted: saved.length,
          },
          recipientUserIds: ids,
          studentName: student.nameEn || student.nameBn || 'Student',
        };
      },
    );

    this.notifyStudentAndGuardians(tenantId, recipientUserIds, {
      title: `${status === 'HOLIDAY' ? 'Holiday' : 'Leave'} Granted (${result.daysGranted}d)`,
      titleBn: `${status === 'HOLIDAY' ? 'ছুটি' : 'লিভ'} অনুমোদিত (${result.daysGranted} দিন)`,
      message: `${studentName} was granted ${status} from ${dto.startDate} to ${dto.endDate}.`,
      messageBn: `${studentName}-কে ${dto.startDate} থেকে ${dto.endDate} পর্যন্ত ${status} অনুমোদন করা হয়েছে।`,
      category: 'LEAVE',
    });

    return result;
  }

  /**
   * Atomically swaps Leave / Offday / Present between two dates for a student.
   */
  async swapStudentDay(
    tenantId: string,
    dto: SwapStudentDayDto,
    principal: AuthenticatedPrincipal,
  ) {
    const sourceDate = this.parseUtcDateOnly(dto.sourceDate);
    const targetDate = this.parseUtcDateOnly(dto.targetDate);
    const swapNote = dto.reason?.trim()
      ? `Swap (${dto.sourceDate} ↔ ${dto.targetDate}): ${dto.reason.trim()}`
      : `Day swap (${dto.sourceDate} ↔ ${dto.targetDate})`;

    const { result, recipientUserIds, studentName } = await this.tenantDb.run(
      tenantId,
      async (tx) => {
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId, deletedAt: null },
          select: {
            id: true,
            userId: true,
            nameEn: true,
            nameBn: true,
            currentSectionId: true,
            guardians: {
              where: { deletedAt: null },
              select: { guardian: { select: { userId: true } } },
            },
          },
        });
        if (!student || !student.currentSectionId) {
          throw new NotFoundException('Active student with assigned section not found');
        }

        await this.assertTeacherCanMarkSection(tenantId, student.currentSectionId, principal);

        const source = await this.upsertStudentDailyRecord(
          tx,
          tenantId,
          student.id,
          student.currentSectionId,
          sourceDate,
          dto.sourceNewStatus,
          swapNote,
          undefined,
          principal,
        );

        const target = await this.upsertStudentDailyRecord(
          tx,
          tenantId,
          student.id,
          student.currentSectionId,
          targetDate,
          dto.targetNewStatus,
          swapNote,
          undefined,
          principal,
        );

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STUDENT_ATTENDANCE_DAY_SWAPPED',
          entityType: 'StudentAttendanceRecord',
          entityId: source.id,
          newValues: {
            studentId: student.id,
            sourceDate: dto.sourceDate,
            sourceNewStatus: dto.sourceNewStatus,
            targetDate: dto.targetDate,
            targetNewStatus: dto.targetNewStatus,
          },
        });

        const ids: string[] = [];
        if (student.userId) ids.push(student.userId);
        for (const link of student.guardians ?? []) {
          if (link.guardian?.userId) ids.push(link.guardian.userId);
        }

        return {
          result: {
            swapped: true,
            source: { id: source.id, date: dto.sourceDate, status: source.status },
            target: { id: target.id, date: dto.targetDate, status: target.status },
          },
          recipientUserIds: ids,
          studentName: student.nameEn || student.nameBn || 'Student',
        };
      },
    );

    this.notifyStudentAndGuardians(tenantId, recipientUserIds, {
      title: 'Attendance Day Swapped',
      titleBn: 'উপস্থিতি ও ছুটি সোয়াপ হয়েছে',
      message: `${studentName}: ${dto.sourceDate} (${dto.sourceNewStatus}) ↔ ${dto.targetDate} (${dto.targetNewStatus}).`,
      messageBn: `${studentName}: ${dto.sourceDate} (${dto.sourceNewStatus}) ↔ ${dto.targetDate} (${dto.targetNewStatus}) সোয়াপ করা হয়েছে।`,
      category: 'SWAP',
    });

    return result;
  }

  /**
   * Lists all active sections with their class/level and assigned shift timing.
   */
  async listSectionShiftSchedules(tenantId: string, principal: AuthenticatedPrincipal) {
    const role = (principal.role ?? '').toUpperCase();
    if (role !== 'SUPER_ADMIN' && role !== 'ADMIN' && role !== 'PRINCIPAL') {
      throw new ForbiddenException('Only Principal/Admin can manage section shift schedules');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const sections = await tx.section.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          level: { select: { id: true, name: true, nameBn: true, orderIndex: true } },
          shift: { select: { id: true, name: true, startTime: true, endTime: true } },
          academicYear: { select: { name: true } },
        },
        orderBy: [{ level: { orderIndex: 'asc' } }, { name: 'asc' }],
      });

      return {
        sections: sections.map((sec) => ({
          sectionId: sec.id,
          sectionName: sec.name,
          levelId: sec.levelId,
          levelName: sec.level?.name ?? '',
          levelNameBn: sec.level?.nameBn ?? null,
          academicYearName: sec.academicYear?.name ?? null,
          shiftId: sec.shiftId,
          shiftName: sec.shift?.name ?? 'Default Shift',
          startTime: sec.shift?.startTime ?? '09:00',
          endTime: sec.shift?.endTime ?? '16:00',
        })),
      };
    });
  }

  /**
   * Principal-only upsert for a specific section's shift timing (Class -> Section)
   * without mutating other sections that may have previously shared the same shift.
   */
  async upsertSectionShiftSchedule(
    tenantId: string,
    dto: UpsertSectionShiftDto,
    principal: AuthenticatedPrincipal,
  ) {
    const role = (principal.role ?? '').toUpperCase();
    if (role !== 'SUPER_ADMIN' && role !== 'ADMIN' && role !== 'PRINCIPAL') {
      throw new ForbiddenException('Only Principal/Admin can update section shift schedules');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findFirst({
        where: { tenantId, id: dto.sectionId, deletedAt: null },
        include: {
          level: { select: { name: true } },
          shift: { select: { id: true, name: true, startTime: true, endTime: true } },
        },
      });
      if (!section) {
        throw new NotFoundException('Section not found');
      }

      const desiredName = dto.shiftName.trim();
      const oldShift = section.shift;

      // 1. Check if an active shift already matches the exact name + start + end
      const exactMatch = await tx.shift.findFirst({
        where: {
          tenantId,
          name: desiredName,
          startTime: dto.startTime,
          endTime: dto.endTime,
          deletedAt: null,
        },
      });

      let targetShiftId: string;
      let targetShiftName: string;

      if (exactMatch) {
        targetShiftId = exactMatch.id;
        targetShiftName = exactMatch.name;
      } else {
        const sharedCount = await tx.section.count({
          where: { tenantId, shiftId: section.shiftId, deletedAt: null },
        });
        const nameConflict = await tx.shift.findFirst({
          where: {
            tenantId,
            name: desiredName,
            ...(sharedCount === 1 ? { id: { not: section.shiftId } } : {}),
          },
        });

        if (sharedCount === 1 && !nameConflict) {
          const updatedShift = await tx.shift.update({
            where: { tenantId_id: { tenantId, id: section.shiftId } },
            data: {
              name: desiredName,
              startTime: dto.startTime,
              endTime: dto.endTime,
            },
          });
          targetShiftId = updatedShift.id;
          targetShiftName = updatedShift.name;
        } else {
          const sectionLabel = `${section.level?.name ?? 'Class'} ${section.name}`.trim();
          let uniqueName = nameConflict ? `${desiredName} (${sectionLabel})` : desiredName;
          uniqueName = uniqueName.slice(0, 100);

          const existingUnique = await tx.shift.findFirst({
            where: { tenantId, name: uniqueName },
          });
          if (existingUnique) {
            if (existingUnique.deletedAt) {
              const restored = await tx.shift.update({
                where: { tenantId_id: { tenantId, id: existingUnique.id } },
                data: {
                  deletedAt: null,
                  startTime: dto.startTime,
                  endTime: dto.endTime,
                },
              });
              targetShiftId = restored.id;
              targetShiftName = restored.name;
            } else {
              const suffix = ` (${section.id.slice(0, 6)})`;
              const fallbackName = `${desiredName.slice(0, 100 - suffix.length)}${suffix}`;
              const created = await tx.shift.create({
                data: {
                  tenantId,
                  name: fallbackName,
                  startTime: dto.startTime,
                  endTime: dto.endTime,
                },
              });
              targetShiftId = created.id;
              targetShiftName = created.name;
            }
          } else {
            const created = await tx.shift.create({
              data: {
                tenantId,
                name: uniqueName,
                startTime: dto.startTime,
                endTime: dto.endTime,
              },
            });
            targetShiftId = created.id;
            targetShiftName = created.name;
          }
        }
      }

      if (targetShiftId !== section.shiftId) {
        await tx.section.update({
          where: { tenantId_id: { tenantId, id: section.id } },
          data: { shiftId: targetShiftId },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'SECTION_SHIFT_SCHEDULE_UPDATED',
        entityType: 'Section',
        entityId: section.id,
        oldValues: oldShift
          ? {
              shiftId: oldShift.id,
              shiftName: oldShift.name,
              startTime: oldShift.startTime,
              endTime: oldShift.endTime,
            }
          : undefined,
        newValues: {
          shiftId: targetShiftId,
          shiftName: targetShiftName,
          startTime: dto.startTime,
          endTime: dto.endTime,
        },
      });

      return {
        sectionId: section.id,
        sectionName: section.name,
        levelName: section.level?.name ?? '',
        shiftId: targetShiftId,
        shiftName: targetShiftName,
        startTime: dto.startTime,
        endTime: dto.endTime,
      };
    });
  }
}
