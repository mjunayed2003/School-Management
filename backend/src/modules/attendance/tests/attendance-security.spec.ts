import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AttendanceCalendarService } from '../services/attendance-calendar.service.js';
import { AttendanceLockService } from '../services/attendance-lock.service.js';
import { StudentAttendanceService } from '../services/student-attendance.service.js';
import { AttendanceReportService } from '../services/attendance-report.service.js';
import { AttendanceEventListener, StudentAbsentEvent } from '../events/attendance.events.js';
import { generateAttendanceQrToken, verifyAttendanceQrToken } from '../utils/qr-token.util.js';
import { AttendanceController } from '../attendance.controller.js';

describe('Attendance Module Security & Adversarial Test Suite', () => {
  const TENANT_A = '11111111-1111-1111-1111-111111111111';
  const TENANT_B = '22222222-2222-2222-2222-222222222222';

  const SECTION_A1 = 'aaaa1111-1111-1111-1111-111111111111';
  const SECTION_A2 = 'aaaa2222-2222-2222-2222-222222222222';

  const STUDENT_1 = 'bbbb1111-1111-1111-1111-111111111111';
  const STUDENT_2 = 'bbbb2222-2222-2222-2222-222222222222';

  const TEACHER_USER_ID = 'cccc1111-1111-1111-1111-111111111111';
  const GUARDIAN_USER_ID = 'dddd1111-1111-1111-1111-111111111111';
  const ADMIN_USER_ID = 'eeee1111-1111-1111-1111-111111111111';

  const TEACHER_PRINCIPAL: AuthenticatedPrincipal = {
    userId: TEACHER_USER_ID,
    tenantId: TENANT_A,
    role: 'TEACHER',
    email: 'teacher@campus.ac.bd',
  };

  const ADMIN_PRINCIPAL: AuthenticatedPrincipal = {
    userId: ADMIN_USER_ID,
    tenantId: TENANT_A,
    role: 'ADMIN',
    email: 'admin@campus.ac.bd',
  };

  const GUARDIAN_PRINCIPAL: AuthenticatedPrincipal = {
    userId: GUARDIAN_USER_ID,
    tenantId: TENANT_A,
    role: 'GUARDIAN',
    email: 'guardian@gmail.com',
  };

  const QR_SECRET = 'super-secret-attendance-key-min-32chars!';

  let mockConfigService: any;
  let mockAuditService: any;

  beforeEach(() => {
    mockConfigService = {
      get: vi.fn().mockImplementation((key: string) => {
        if (key === 'attendanceQrSecret') {
          return { unwrap: () => QR_SECRET };
        }
        return null;
      }),
    };

    mockAuditService = {
      record: vi.fn().mockResolvedValue(undefined),
    };
  });

  // ============================================================================
  // 1. Teacher Section Access Boundary
  // ============================================================================
  describe('1. Teacher Section Access Policy Enforcement', () => {
    it('blocks teacher from marking attendance in an unassigned section', async () => {
      const mockTeachersPublicService = {
        getTeacherAssignedSectionIds: vi.fn().mockResolvedValue([SECTION_A1]),
        getClassTeacherSectionId: vi.fn().mockResolvedValue(null),
      };

      const service = new StudentAttendanceService(
        {} as any,
        mockAuditService,
        mockConfigService,
        {} as any,
        {} as any,
        {} as any,
        mockTeachersPublicService as any,
      );

      // SECTION_A2 is not assigned to the teacher
      await expect(
        service.bulkMarkAttendance(
          TENANT_A,
          {
            sectionId: SECTION_A2,
            date: '2026-11-16',
            records: [{ studentId: STUDENT_1, status: 'PRESENT' }],
          },
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrowError(ForbiddenException);

      await expect(
        service.bulkMarkAttendance(
          TENANT_A,
          {
            sectionId: SECTION_A2,
            date: '2026-11-16',
            records: [{ studentId: STUDENT_1, status: 'PRESENT' }],
          },
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrow(/You are not assigned to mark attendance for this section/i);
    });

    it('allows teacher to mark attendance in an assigned section', async () => {
      const mockTeachersPublicService = {
        getTeacherAssignedSectionIds: vi.fn().mockResolvedValue([SECTION_A1]),
        getClassTeacherSectionId: vi.fn().mockResolvedValue(null),
      };

      const mockTx = {
        section: {
          findFirst: vi.fn().mockResolvedValue({ id: SECTION_A1, tenantId: TENANT_A }),
        },
        studentAttendanceRecord: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockImplementation(async ({ data }) => ({
            id: 'rec_1',
            ...data,
            isLocked: false,
          })),
        },
        attendanceSetting: {
          findUnique: vi.fn().mockResolvedValue(null),
          create: vi.fn().mockResolvedValue({
            id: 'set_1',
            tenantId: TENANT_A,
            weeklyOffDays: ['FRIDAY', 'SATURDAY'],
            editLockWindowMinutes: 1440,
            qrValiditySeconds: 60,
            enablePeriodAttendance: false,
            enableAbsentSms: false,
            absentSmsTemplateCode: 'STUDENT_ABSENT',
          }),
        },
        attendanceHoliday: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
        userRole: {
          count: vi.fn().mockResolvedValue(0),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_t, cb) => cb(mockTx)),
      } as any;

      const calendarService = new AttendanceCalendarService(mockTenantDb, mockAuditService);
      const lockService = new AttendanceLockService(calendarService, mockTenantDb);

      const service = new StudentAttendanceService(
        mockTenantDb,
        mockAuditService,
        mockConfigService,
        calendarService,
        lockService,
        { handleStudentAbsent: vi.fn() } as any,
        mockTeachersPublicService as any,
      );

      const todayStr = new Date().toISOString().slice(0, 10);
      const result = await service.bulkMarkAttendance(
        TENANT_A,
        {
          sectionId: SECTION_A1,
          date: todayStr,
          records: [{ studentId: STUDENT_1, status: 'PRESENT' }],
        },
        TEACHER_PRINCIPAL,
      );

      expect(result.markedCount).toBe(1);
      expect(result.updatedCount).toBe(0);
      expect(result.records[0]?.status).toBe('PRESENT');
    });
  });

  // ============================================================================
  // 2. Idempotent Duplicate Marking
  // ============================================================================
  describe('2. Idempotency & Duplicate Marking Guarantee', () => {
    it('updates existing attendance record without duplicate row insertion', async () => {
      const todayStr = new Date().toISOString().slice(0, 10);
      const existingRecord = {
        id: 'rec_existing',
        tenantId: TENANT_A,
        studentId: STUDENT_1,
        sectionId: SECTION_A1,
        date: new Date(todayStr),
        period: 'DAILY',
        status: 'ABSENT',
        remarks: 'Initial mark',
        isLocked: false,
      };

      const mockTx = {
        section: {
          findFirst: vi.fn().mockResolvedValue({ id: SECTION_A1, tenantId: TENANT_A }),
        },
        studentAttendanceRecord: {
          findUnique: vi.fn().mockResolvedValue(existingRecord),
          update: vi.fn().mockImplementation(async ({ data }) => ({
            ...existingRecord,
            ...data,
          })),
        },
        attendanceSetting: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'set_1',
            tenantId: TENANT_A,
            weeklyOffDays: ['FRIDAY', 'SATURDAY'],
            editLockWindowMinutes: 1440,
            qrValiditySeconds: 60,
            enablePeriodAttendance: false,
            enableAbsentSms: false,
            absentSmsTemplateCode: 'STUDENT_ABSENT',
          }),
        },
        attendanceHoliday: {
          findFirst: vi.fn().mockResolvedValue(null),
        },
        userRole: {
          count: vi.fn().mockResolvedValue(0),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_t, cb) => cb(mockTx)),
      } as any;

      const calendarService = new AttendanceCalendarService(mockTenantDb, mockAuditService);
      const lockService = new AttendanceLockService(calendarService, mockTenantDb);

      const service = new StudentAttendanceService(
        mockTenantDb,
        mockAuditService,
        mockConfigService,
        calendarService,
        lockService,
        { handleStudentAbsent: vi.fn() } as any,
      );

      // Re-mark as PRESENT
      const result = await service.bulkMarkAttendance(
        TENANT_A,
        {
          sectionId: SECTION_A1,
          date: todayStr,
          records: [{ studentId: STUDENT_1, status: 'PRESENT', remarks: 'Late arrived' }],
        },
        ADMIN_PRINCIPAL,
      );

      expect(result.markedCount).toBe(0);
      expect(result.updatedCount).toBe(1);
      expect(result.records[0]?.status).toBe('PRESENT');
      expect(mockTx.studentAttendanceRecord.update).toHaveBeenCalledOnce();
    });
  });

  // ============================================================================
  // 3. QR Token Security: Expiry, Replay & Forgery
  // ============================================================================
  describe('3. QR Token Security & Anti-Replay', () => {
    it('rejects expired QR tokens', () => {
      const generated = generateAttendanceQrToken({
        tenantId: TENANT_A,
        sectionId: SECTION_A1,
        date: '2026-11-16',
        validitySeconds: 15,
        secret: QR_SECRET,
      });

      // Advance clock past expiration
      vi.spyOn(Date, 'now').mockReturnValue((generated.exp + 10) * 1000);

      expect(() => verifyAttendanceQrToken(generated.token, QR_SECRET, TENANT_A)).toThrowError(
        /QR token has expired/i,
      );

      vi.restoreAllMocks();
    });

    it('rejects forged or tampered QR tokens', () => {
      const generated = generateAttendanceQrToken({
        tenantId: TENANT_A,
        sectionId: SECTION_A1,
        date: '2026-11-16',
        validitySeconds: 60,
        secret: QR_SECRET,
      });

      const parts = generated.token.split('.');
      // Tamper payload
      const tamperedPayload = Buffer.from(
        JSON.stringify({ tenantId: TENANT_A, sectionId: SECTION_A2, exp: generated.exp }),
      ).toString('base64url');

      const forgedToken = `${tamperedPayload}.${parts[1]}`;

      expect(() => verifyAttendanceQrToken(forgedToken, QR_SECRET, TENANT_A)).toThrowError(
        /signature verification failed/i,
      );
    });

    it('rejects QR replay within the same time window', async () => {
      const generated = generateAttendanceQrToken({
        tenantId: TENANT_A,
        sectionId: SECTION_A1,
        date: '2026-11-16',
        validitySeconds: 60,
        secret: QR_SECRET,
      });

      const mockTx = {
        studentEnrollment: {
          findFirst: vi.fn().mockResolvedValue({ id: 'enr-1' }),
        },
        qrAttendanceScan: {
          findUnique: vi.fn().mockResolvedValue({ id: 'scan_already_recorded' }),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_t, cb) => cb(mockTx)),
      } as any;

      const service = new StudentAttendanceService(
        mockTenantDb,
        mockAuditService,
        mockConfigService,
        {} as any,
        {} as any,
        {} as any,
      );

      await expect(
        service.scanQrAttendance(
          TENANT_A,
          {
            token: generated.token,
            studentId: STUDENT_1,
            scannedBy: 'STUDENT',
          },
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrowError(ConflictException);

      await expect(
        service.scanQrAttendance(
          TENANT_A,
          {
            token: generated.token,
            studentId: STUDENT_1,
            scannedBy: 'STUDENT',
          },
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrow(/already been recorded for this time window/i);
    });
  });

  // ============================================================================
  // 4. Locked Historical Attendance & Override Permission
  // ============================================================================
  describe('4. Historical Edit Lock & Override Authorization', () => {
    it('blocks editing a locked record without attendance.override permission', async () => {
      const lockedRecord = {
        id: 'rec_locked',
        tenantId: TENANT_A,
        studentId: STUDENT_1,
        date: new Date('2026-11-01'), // Old date past lock window
        isLocked: true,
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_t, cb) =>
          cb({
            attendanceSetting: {
              findUnique: vi.fn().mockResolvedValue({ editLockWindowMinutes: 60 }),
            },
            userRole: {
              count: vi.fn().mockResolvedValue(0), // No override permission
            },
          }),
        ),
      } as any;

      const calendarService = new AttendanceCalendarService(mockTenantDb, mockAuditService);
      const lockService = new AttendanceLockService(calendarService, mockTenantDb);

      await expect(
        lockService.assertCanModifyRecord(
          TENANT_A,
          lockedRecord.date,
          lockedRecord.isLocked,
          undefined,
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrowError(ForbiddenException);
    });

    it('requires an override reason when modifying locked records with permission', async () => {
      const mockTenantDb = {
        run: vi.fn().mockImplementation(async (_t, cb) =>
          cb({
            attendanceSetting: {
              findUnique: vi.fn().mockResolvedValue({ editLockWindowMinutes: 60 }),
            },
            userRole: {
              count: vi.fn().mockResolvedValue(1), // Has override permission
            },
          }),
        ),
      } as any;

      const calendarService = new AttendanceCalendarService(mockTenantDb, mockAuditService);
      const lockService = new AttendanceLockService(calendarService, mockTenantDb);

      // Missing reason
      await expect(
        lockService.assertCanModifyRecord(
          TENANT_A,
          new Date('2026-11-01'),
          true,
          '',
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrowError(BadRequestException);

      // Valid reason succeeds
      await expect(
        lockService.assertCanModifyRecord(
          TENANT_A,
          new Date('2026-11-01'),
          true,
          'Principal approved medical exemption',
          TEACHER_PRINCIPAL,
        ),
      ).resolves.toBeUndefined();
    });
  });

  // ============================================================================
  // 5. Guardian Scoping & Child Isolation (No IDOR)
  // ============================================================================
  describe('5. Guardian Attendance Scoping (IDOR Defense)', () => {
    it('returns 404 Not Found when a guardian attempts to query unlinked student attendance', async () => {
      const mockGuardiansPublicService = {
        getLinkedStudentIdsForGuardian: vi.fn().mockResolvedValue([STUDENT_1]), // Only STUDENT_1 linked
      };

      const reportService = new AttendanceReportService(
        {} as any,
        {} as any,
        mockGuardiansPublicService as any,
      );

      // Guardian queries STUDENT_2
      await expect(
        reportService.getStudentAttendancePercentage(
          TENANT_A,
          { studentId: STUDENT_2 },
          GUARDIAN_PRINCIPAL,
        ),
      ).rejects.toThrowError(NotFoundException);
    });

    it('allows guardian to view attendance for their linked child', async () => {
      const mockGuardiansPublicService = {
        getLinkedStudentIdsForGuardian: vi.fn().mockResolvedValue([STUDENT_1]),
      };

      const mockTx = {
        student: {
          findUnique: vi.fn().mockResolvedValue({
            id: STUDENT_1,
            studentCode: 'STD001',
            nameEn: 'Sadia Rahman',
            nameBn: 'সাদিয়া রহমান',
          }),
        },
        studentAttendanceRecord: {
          findMany: vi.fn().mockResolvedValue([
            { status: 'PRESENT', date: new Date('2026-11-10') },
            { status: 'PRESENT', date: new Date('2026-11-11') },
            { status: 'ABSENT', date: new Date('2026-11-12') },
          ]),
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_t, cb) => cb(mockTx)),
      } as any;

      const reportService = new AttendanceReportService(
        mockTenantDb,
        {} as any,
        mockGuardiansPublicService as any,
      );

      const result = await reportService.getStudentAttendancePercentage(
        TENANT_A,
        { studentId: STUDENT_1 },
        GUARDIAN_PRINCIPAL,
      );

      expect(result.studentId).toBe(STUDENT_1);
      expect(result.totalWorkingDays).toBe(3);
      expect(result.presentDays).toBe(2);
      expect(result.absentDays).toBe(1);
      expect(result.attendancePercentage).toBe(66.67);
    });
  });

  // ============================================================================
  // 6. Absent Event Deduplication
  // ============================================================================
  describe('6. Student Absent Event Deduplication', () => {
    it('dispatches absent SMS alert with unique per-student per-day idempotency key', async () => {
      const mockNotificationsService = {
        sendTemplatedSms: vi.fn().mockResolvedValue({ id: 'sms_log_1' }),
      };

      const listener = new AttendanceEventListener(mockNotificationsService as any);

      const event = new StudentAbsentEvent(
        TENANT_A,
        STUDENT_1,
        SECTION_A1,
        '2026-11-16',
        'Sadia Rahman',
        '+8801711223344',
      );

      await listener.handleStudentAbsent(event);

      expect(mockNotificationsService.sendTemplatedSms).toHaveBeenCalledOnce();
      expect(mockNotificationsService.sendTemplatedSms).toHaveBeenCalledWith(
        TENANT_A,
        expect.objectContaining({
          recipient: '+8801711223344',
          templateCode: 'STUDENT_ABSENT',
          idempotencyKey: `absent_sms:${TENANT_A}:${STUDENT_1}:2026-11-16`,
        }),
      );
    });
  });

  // ============================================================================
  // 7. Cross-Tenant QR Token Isolation
  // ============================================================================
  describe('7. Cross-Tenant Token Isolation', () => {
    it('rejects QR token generated in Tenant A when scanned under Tenant B', () => {
      const tokenTenantA = generateAttendanceQrToken({
        tenantId: TENANT_A,
        sectionId: SECTION_A1,
        date: '2026-11-16',
        validitySeconds: 60,
        secret: QR_SECRET,
      });

      expect(() => verifyAttendanceQrToken(tokenTenantA.token, QR_SECRET, TENANT_B)).toThrowError(
        /Cross-tenant QR token usage is strictly prohibited/i,
      );
    });
  });

  // ============================================================================
  // 8. Phase 1b Adversarial Regressions (Proxy Attendance & Section Mismatch)
  // ============================================================================
  describe('8. Phase 1b Adversarial Regressions', () => {
    it('rejects proxy attendance when student user attempts to mark attendance for another studentId (Finding 4)', async () => {
      const token = generateAttendanceQrToken({
        tenantId: TENANT_A,
        sectionId: SECTION_A1,
        date: '2026-11-16',
        validitySeconds: 60,
        secret: QR_SECRET,
      });

      const mockStudentsService = {
        getStudentByUserId: vi.fn().mockResolvedValue({
          id: STUDENT_1, // Logged in user is STUDENT_1
        }),
      };

      const service = new StudentAttendanceService(
        {} as any,
        mockAuditService,
        mockConfigService,
        {} as any,
        {} as any,
        {} as any,
        undefined,
        mockStudentsService as any,
      );

      const studentPrincipal: AuthenticatedPrincipal = {
        userId: 'student-user-1',
        tenantId: TENANT_A,
        role: 'STUDENT',
      };

      // Student 1 attempts to submit Student 2's ID (proxy attendance)
      await expect(
        service.scanQrAttendance(
          TENANT_A,
          {
            token: token.token,
            studentId: STUDENT_2, // Attempting proxy for friend
            scannedBy: 'STUDENT',
          },
          studentPrincipal,
        ),
      ).rejects.toThrow(/Proxy attendance violation/);
    });

    it('rejects attendance scan when student is not enrolled in the QR tokens section (Finding 4)', async () => {
      const token = generateAttendanceQrToken({
        tenantId: TENANT_A,
        sectionId: SECTION_A1, // Token generated for Section A1
        date: '2026-11-16',
        validitySeconds: 60,
        secret: QR_SECRET,
      });

      const mockTx = {
        studentEnrollment: {
          findFirst: vi.fn().mockResolvedValue(null), // Student is NOT in Section A1
        },
      };

      const mockTenantDb = {
        run: vi.fn().mockImplementation((_t, cb) => cb(mockTx)),
      } as any;

      const service = new StudentAttendanceService(
        mockTenantDb,
        mockAuditService,
        mockConfigService,
        {} as any,
        {} as any,
        {} as any,
      );

      await expect(
        service.scanQrAttendance(
          TENANT_A,
          {
            token: token.token,
            studentId: STUDENT_1,
            scannedBy: 'STUDENT',
          },
          TEACHER_PRINCIPAL,
        ),
      ).rejects.toThrow(/Section mismatch: Student is not actively enrolled in the section/);
    });
  });

  describe('Leave Request & Balance IDOR Controls (Red Team Finding 1)', () => {
    it('prevents regular teacher from viewing leave balances of another teacher', async () => {
      const mockStaffAttendanceService = {
        getStaffLeaveBalances: vi.fn().mockResolvedValue([]),
        requestLeave: vi.fn().mockResolvedValue({ id: 'leave-1' }),
      };
      const controller = new AttendanceController(
        {} as any,
        mockStaffAttendanceService as any,
        {} as any,
        {} as any,
      );

      const req = {
        user: {
          userId: TEACHER_USER_ID,
          tenantId: TENANT_A,
          role: 'TEACHER',
          permissions: ['leave.request'],
        },
      } as any;

      // When teacher tries to access another teacher's balance
      await expect(
        controller.getStaffLeaveBalances(req, 'victim-teacher-uuid', '2026'),
      ).rejects.toThrow(ForbiddenException);

      // When teacher requests their own balance, it succeeds
      await controller.getStaffLeaveBalances(req, TEACHER_USER_ID, '2026');
      expect(mockStaffAttendanceService.getStaffLeaveBalances).toHaveBeenCalledWith(
        TENANT_A,
        TEACHER_USER_ID,
        2026,
      );
    });

    it('prevents regular teacher from forging leave request for another teacher', async () => {
      const mockStaffAttendanceService = {
        getStaffLeaveBalances: vi.fn().mockResolvedValue([]),
        requestLeave: vi.fn().mockResolvedValue({ id: 'leave-1' }),
      };
      const controller = new AttendanceController(
        {} as any,
        mockStaffAttendanceService as any,
        {} as any,
        {} as any,
      );

      const req = {
        user: {
          userId: TEACHER_USER_ID,
          tenantId: TENANT_A,
          role: 'TEACHER',
          permissions: ['leave.request'],
        },
      } as any;

      const validBody = {
        leaveTypeCode: 'CASUAL',
        startDate: '2026-11-25',
        endDate: '2026-11-26',
        reason: 'Personal urgent work',
      };

      await expect(controller.requestLeave(req, validBody, 'victim-teacher-uuid')).rejects.toThrow(
        ForbiddenException,
      );

      // Admins/Principals CAN manage leave for another teacher
      const adminReq = {
        user: {
          userId: ADMIN_USER_ID,
          tenantId: TENANT_A,
          role: 'PRINCIPAL',
          permissions: ['leave.request', 'leave.approve'],
        },
      } as any;

      await controller.requestLeave(adminReq, validBody, 'victim-teacher-uuid');
      expect(mockStaffAttendanceService.requestLeave).toHaveBeenCalledWith(
        TENANT_A,
        'victim-teacher-uuid',
        expect.any(Object),
        adminReq.user,
      );
    });
  });
});
