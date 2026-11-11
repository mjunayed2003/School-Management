import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AttendanceService } from './attendance.service.js';

describe('Phase 5: Smart Attendance & Biometric System Unit Tests', () => {
  let prismaMock: any;
  let attendanceService: AttendanceService;

  beforeEach(() => {
    prismaMock = {
      raw: {
        section: {
          findFirst: vi.fn(),
        },
        holiday: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
        },
        studentEnrollment: {
          findMany: vi.fn(),
          count: vi.fn(),
        },
        studentAttendance: {
          findUnique: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
          groupBy: vi.fn(),
        },
        staffAttendance: {
          findUnique: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          groupBy: vi.fn(),
        },
        subjectAttendance: {
          findUnique: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        biometricDevice: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
        },
        attendanceRawLog: {
          create: vi.fn(),
          update: vi.fn(),
        },
        student: {
          findFirst: vi.fn(),
        },
        user: {
          findFirst: vi.fn(),
          count: vi.fn(),
        },
        smsWallet: {
          findUnique: vi.fn(),
          update: vi.fn(),
        },
        smsTransaction: {
          create: vi.fn(),
        },
        school: {
          findUnique: vi.fn(),
        },
        $transaction: vi.fn((callback) => callback(prismaMock.raw)),
      },
    };

    attendanceService = new AttendanceService(prismaMock as any);
  });

  describe('Fast Teacher UI - Bulk Student Attendance', () => {
    it('records attendance for class section defaulting unlisted students to PRESENT', async () => {
      prismaMock.raw.section.findFirst.mockResolvedValue({ id: 'sec-1', name: 'A' });
      prismaMock.raw.holiday.findFirst.mockResolvedValue(null);

      const enrollments = [
        {
          studentId: 'stu-1',
          student: { id: 'stu-1', studentId: 'STD-001', firstName: 'Rahim', lastName: 'Uddin' },
        },
        {
          studentId: 'stu-2',
          student: { id: 'stu-2', studentId: 'STD-002', firstName: 'Karim', lastName: 'Miah' },
        },
        {
          studentId: 'stu-3',
          student: { id: 'stu-3', studentId: 'STD-003', firstName: 'Salma', lastName: 'Akter' },
        },
      ];
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue(enrollments);
      prismaMock.raw.studentAttendance.findUnique.mockResolvedValue(null);
      prismaMock.raw.studentAttendance.create.mockResolvedValue({ id: 'att-1' });

      const res = await attendanceService.recordStudentAttendanceBulk('school-1', 'teacher-1', {
        sessionId: 'session-2026',
        classId: 'class-6',
        sectionId: 'sec-1',
        date: '2026-03-01',
        defaultStatus: 'PRESENT',
        source: 'MANUAL',
        overrides: [
          { studentId: 'stu-2', status: 'ABSENT', remarks: 'Sick leave' },
          { studentId: 'stu-3', status: 'LATE', lateMinutes: 20 },
        ],
      });

      expect(res.success).toBe(true);
      expect(res.totalStudents).toBe(3);
      expect(res.presentCount).toBe(1); // stu-1 defaulted to PRESENT
      expect(res.absentCount).toBe(1); // stu-2
      expect(res.lateCount).toBe(1); // stu-3
      expect(prismaMock.raw.studentAttendance.create).toHaveBeenCalledTimes(3);
    });

    it('retrieves the attendance sheet for a section on a given date', async () => {
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          rollNumber: 1,
          student: {
            id: 'stu-1',
            studentId: 'STD-001',
            firstName: 'Rahim',
            lastName: 'Uddin',
            gender: 'MALE',
          },
        },
      ]);

      prismaMock.raw.studentAttendance.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          status: 'PRESENT',
          inTime: new Date('2026-03-01T08:00:00Z'),
          lateMinutes: 0,
        },
      ]);

      const sheetRes = await attendanceService.getSectionAttendanceSheet(
        'school-1',
        'session-2026',
        'class-6',
        'sec-1',
        '2026-03-01',
      );

      expect(sheetRes.totalEnrolled).toBe(1);
      expect(sheetRes.sheet[0].studentId).toBe('stu-1');
      expect(sheetRes.sheet[0].status).toBe('PRESENT');
    });
  });

  describe('Biometric Device & Hardware Webhook Ingestion', () => {
    it('registers a new biometric device with API key', async () => {
      prismaMock.raw.biometricDevice.create.mockResolvedValue({
        id: 'dev-1',
        schoolId: 'school-1',
        name: 'Gate Turnstile',
        deviceType: 'ZKTECO',
        deviceIdentifier: 'ZK-998877',
        apiKey: 'secret-key-1234',
        status: 'ONLINE',
      });

      const dev = await attendanceService.registerDevice('school-1', {
        name: 'Gate Turnstile',
        deviceType: 'ZKTECO',
        deviceIdentifier: 'ZK-998877',
        apiKey: 'secret-key-1234',
      });

      expect(dev.id).toBe('dev-1');
      expect(dev.deviceIdentifier).toBe('ZK-998877');
    });

    it('rejects punch webhook with invalid device credentials', async () => {
      prismaMock.raw.biometricDevice.findFirst.mockResolvedValue(null);

      await expect(
        attendanceService.processBiometricWebhook({
          deviceIdentifier: 'INVALID',
          apiKey: 'WRONG',
          punches: [],
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('processes first punch of student and marks LATE when exceeding shift grace period', async () => {
      prismaMock.raw.biometricDevice.findFirst.mockResolvedValue({
        id: 'dev-1',
        schoolId: 'school-1',
        deviceIdentifier: 'ZK-001',
        apiKey: 'key123',
      });
      prismaMock.raw.biometricDevice.update.mockResolvedValue({});
      prismaMock.raw.attendanceRawLog.create.mockResolvedValue({ id: 'raw-1' });
      prismaMock.raw.attendanceRawLog.update.mockResolvedValue({});

      // Student starts at 08:00 AM UTC, 15 min grace (until 08:15). Punch is at 08:30 AM -> LATE
      prismaMock.raw.student.findFirst.mockResolvedValue({
        id: 'stu-10',
        studentId: 'STD-10',
        enrollments: [
          {
            sessionId: 'sess-1',
            classId: 'cls-1',
            sectionId: 'sec-1',
            section: {
              shift: {
                startTime: '08:00',
                endTime: '13:00',
              },
            },
          },
        ],
      });

      prismaMock.raw.studentAttendance.findUnique.mockResolvedValue(null);
      prismaMock.raw.studentAttendance.create.mockResolvedValue({ id: 'att-10', status: 'LATE' });

      const res = await attendanceService.processBiometricWebhook({
        deviceIdentifier: 'ZK-001',
        apiKey: 'key123',
        punches: [
          {
            cardOrUserId: 'STD-10',
            punchTime: '2026-03-01T08:30:00.000Z',
            punchType: 'IN',
          },
        ],
      });

      expect(res.success).toBe(true);
      expect(res.processedCount).toBe(1);
      expect(prismaMock.raw.studentAttendance.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'LATE',
            lateMinutes: 30,
            source: 'BIOMETRIC_DEVICE',
          }),
        }),
      );
    });

    it('updates outTime on subsequent punch later in the day', async () => {
      prismaMock.raw.biometricDevice.findFirst.mockResolvedValue({
        id: 'dev-1',
        schoolId: 'school-1',
      });
      prismaMock.raw.biometricDevice.update.mockResolvedValue({});
      prismaMock.raw.attendanceRawLog.create.mockResolvedValue({ id: 'raw-2' });
      prismaMock.raw.attendanceRawLog.update.mockResolvedValue({});

      prismaMock.raw.student.findFirst.mockResolvedValue({
        id: 'stu-10',
        enrollments: [
          {
            sessionId: 'sess-1',
            classId: 'cls-1',
            sectionId: 'sec-1',
            section: { shift: { startTime: '08:00', endTime: '13:00' } },
          },
        ],
      });

      // Existing punch exists
      prismaMock.raw.studentAttendance.findUnique.mockResolvedValue({
        id: 'att-10',
        inTime: new Date('2026-03-01T07:55:00.000Z'),
      });
      prismaMock.raw.studentAttendance.update.mockResolvedValue({ id: 'att-10' });

      const res = await attendanceService.processBiometricWebhook({
        deviceIdentifier: 'ZK-001',
        apiKey: 'key123',
        punches: [
          {
            cardOrUserId: 'STD-10',
            punchTime: '2026-03-01T13:05:00.000Z',
            punchType: 'OUT',
          },
        ],
      });

      expect(res.processedCount).toBe(1);
      expect(prismaMock.raw.studentAttendance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'att-10' },
          data: expect.objectContaining({
            outTime: new Date('2026-03-01T13:05:00.000Z'),
          }),
        }),
      );
    });
  });

  describe('Automated Absent SMS Dispatcher', () => {
    it('dispatches absent SMS and deducts credits from wallet', async () => {
      const absentees = [
        {
          id: 'att-1',
          student: {
            studentGuardians: [
              {
                isPrimary: true,
                guardian: { phone: '01711223344' },
              },
            ],
          },
        },
        {
          id: 'att-2',
          student: {
            studentGuardians: [
              {
                isPrimary: true,
                guardian: { phone: '01811223344' },
              },
            ],
          },
        },
      ];

      prismaMock.raw.studentAttendance.findMany.mockResolvedValue(absentees);
      prismaMock.raw.smsWallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        schoolId: 'school-1',
        balance: 100,
      });
      prismaMock.raw.school.findUnique.mockResolvedValue({ name: 'Model High School' });
      prismaMock.raw.smsWallet.update.mockResolvedValue({});
      prismaMock.raw.smsTransaction.create.mockResolvedValue({});
      prismaMock.raw.studentAttendance.updateMany.mockResolvedValue({ count: 2 });

      const res = await attendanceService.triggerAbsentSmsAlerts('school-1', {
        date: '2026-03-01',
      });

      expect(res.success).toBe(true);
      expect(res.dispatchedCount).toBe(2);
      expect(res.remainingSmsBalance).toBe(98);
      expect(prismaMock.raw.smsWallet.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { balance: { decrement: 2 } },
        }),
      );
      expect(prismaMock.raw.studentAttendance.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['att-1', 'att-2'] } },
          data: { isSmsSent: true },
        }),
      );
    });

    it('throws BadRequestException if SMS wallet balance is insufficient', async () => {
      prismaMock.raw.studentAttendance.findMany.mockResolvedValue([
        {
          id: 'att-1',
          student: {
            studentGuardians: [
              { isPrimary: true, guardian: { phone: '01711223344' } },
            ],
          },
        },
      ]);
      prismaMock.raw.smsWallet.findUnique.mockResolvedValue({
        id: 'wallet-1',
        schoolId: 'school-1',
        balance: 0,
      });

      await expect(
        attendanceService.triggerAbsentSmsAlerts('school-1', { date: '2026-03-01' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Monthly Attendance Matrix & Dashboard Overview', () => {
    it('generates monthly attendance register matrix for class section', async () => {
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          student: { id: 'stu-1', studentId: 'STD-01', firstName: 'Sadia', lastName: 'Sultana' },
          rollNumber: 1,
        },
      ]);

      prismaMock.raw.studentAttendance.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          date: new Date('2026-03-01'),
          status: 'PRESENT',
        },
        {
          studentId: 'stu-1',
          date: new Date('2026-03-02'),
          status: 'ABSENT',
        },
      ]);

      prismaMock.raw.holiday.findMany.mockResolvedValue([]);

      const matrix = await attendanceService.getMonthlyAttendanceMatrix('school-1', {
        sessionId: 'session-2026',
        classId: 'class-6',
        sectionId: 'sec-1',
        year: 2026,
        month: 3,
      });

      expect(matrix.month).toBe(3);
      expect(matrix.totalStudents).toBe(1);
      expect(matrix.matrix[0].dailyStatus[1]).toBe('P');
      expect(matrix.matrix[0].dailyStatus[2]).toBe('A');
      expect(matrix.matrix[0].summary.present).toBe(1);
      expect(matrix.matrix[0].summary.absent).toBe(1);
      expect(matrix.matrix[0].summary.percentage).toBe(50);
    });

    it('calculates daily attendance dashboard statistics', async () => {
      prismaMock.raw.studentEnrollment.count.mockResolvedValue(100);
      prismaMock.raw.studentAttendance.groupBy.mockResolvedValue([
        { status: 'PRESENT', _count: { status: 80 } },
        { status: 'LATE', _count: { status: 10 } },
        { status: 'ABSENT', _count: { status: 10 } },
      ]);
      prismaMock.raw.staffAttendance.groupBy.mockResolvedValue([
        { status: 'PRESENT', _count: { status: 20 } },
      ]);
      prismaMock.raw.user.count.mockResolvedValue(20);

      const stats = await attendanceService.getTodayAttendanceStats('school-1', '2026-03-01');

      expect(stats.students.total).toBe(100);
      expect(stats.students.present).toBe(80);
      expect(stats.students.late).toBe(10);
      expect(stats.students.absent).toBe(10);
      expect(stats.students.attendancePercentage).toBe(90);
      expect(stats.staff.attendancePercentage).toBe(100);
    });
  });
});

