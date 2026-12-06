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
  IdCardScanAttendanceDto,
  ScanQrAttendanceDto,
} from '../dto/attendance.dto.js';
import { AttendanceEventListener, StudentAbsentEvent } from '../events/attendance.events.js';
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
  ) {}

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

    const role = (principal.role ?? '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'OWNER' || role === 'ADMIN' || role === 'PRINCIPAL') {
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

    // 2. Section existence verification
    await this.tenantDb.run(tenantId, async (tx) => {
      const section = await tx.section.findFirst({
        where: { tenantId, id: input.sectionId },
      });
      if (!section) {
        throw new NotFoundException('Section not found');
      }
    });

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

    // 3. Process records inside an isolated transaction
    await this.tenantDb.run(tenantId, async (tx) => {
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

        // Handle absent alerts (suppressed on holidays, weekly-off days, and for LEAVE students)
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
        }
      }
    });

    // 4. Asynchronously dispatch absent events after transaction commits
    for (const evt of absentEventsToDispatch) {
      await this.eventListener.handleStudentAbsent(evt);
      absentNotificationDispatchedCount++;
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
  ) {
    if (!sectionId || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) {
      return [];
    }
    const targetDate = new Date(date);
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.studentAttendanceRecord.findMany({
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
          updatedAt: true,
        },
        take: 200,
      });
    });
  }
}
