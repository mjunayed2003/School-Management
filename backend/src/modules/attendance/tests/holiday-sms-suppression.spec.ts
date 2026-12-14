import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AttendanceEventListener, StudentPresentEvent } from '../events/attendance.events.js';
import { StudentAttendanceService } from '../services/student-attendance.service.js';

function createService(
  workingDayResult: {
    isWorkingDay: boolean;
    reason?: 'WEEKLY_OFF' | 'HOLIDAY';
    holidayName?: string;
  },
  enableAbsentSms = true,
  options?: {
    existingRecord?: {
      id: string;
      studentId: string;
      status: string;
      date: Date;
      period: string;
      isLocked: boolean;
      remarks?: string | null;
    } | null;
    dailyLeaveStudentIds?: string[];
  },
) {
  const handleStudentAbsent = vi.fn().mockResolvedValue(undefined);
  const handleStudentPresent = vi.fn().mockResolvedValue(undefined);

  const mockTx = {
    section: {
      findFirst: vi.fn().mockResolvedValue({ id: 'sec-1', tenantId: 't-1' }),
    },
    studentAttendanceRecord: {
      findMany: vi
        .fn()
        .mockResolvedValue((options?.dailyLeaveStudentIds ?? []).map((id) => ({ studentId: id }))),
      findUnique: vi.fn().mockResolvedValue(options?.existingRecord ?? null),
      update: vi.fn().mockImplementation(async ({ data }: any) => ({
        id: options?.existingRecord?.id ?? 'rec-upd',
        studentId: options?.existingRecord?.studentId ?? 'stu-1',
        status: data.status,
        period: options?.existingRecord?.period ?? 'DAILY',
        isLocked: false,
      })),
      create: vi.fn().mockImplementation(async ({ data }: any) => ({
        id: `rec-${data.studentId}`,
        studentId: data.studentId,
        status: data.status,
        period: data.period,
        isLocked: false,
      })),
    },
    student: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'stu-1',
        nameEn: 'Test Student',
        nameBn: 'টেস্ট শিক্ষার্থী',
        guardians: [{ guardian: { phone: '+8801711000001' } }],
      }),
    },
  };

  const tenantDb = {
    run: vi.fn().mockImplementation(async (_tenantId: string, fn: any) => fn(mockTx)),
  };

  const calendarService = {
    getOrCreateSettings: vi.fn().mockResolvedValue({
      weeklyOffDays: ['FRIDAY', 'SATURDAY'],
      editLockWindowMinutes: 1440,
      qrValiditySeconds: 60,
      enablePeriodAttendance: false,
      enableAbsentSms,
      absentSmsTemplateCode: 'STUDENT_ABSENT',
    }),
    checkDateWorkingDay: vi.fn().mockResolvedValue(workingDayResult),
  };

  const service = new StudentAttendanceService(
    tenantDb as any,
    { record: vi.fn() } as any,
    { get: vi.fn() } as any,
    calendarService as any,
    { assertCanModifyRecord: vi.fn() } as any,
    { handleStudentAbsent, handleStudentPresent } as any,
  );

  return { service, handleStudentAbsent, handleStudentPresent };
}

const PRINCIPAL_USER = {
  userId: 'usr-principal-1',
  tenantId: 't-1',
  role: 'PRINCIPAL',
} as any;

describe('StudentAttendanceService — Holiday, Weekly-Off & Leave SMS Suppression', () => {
  it('suppresses Absent SMS on a configured Holiday', async () => {
    const { service, handleStudentAbsent } = createService({
      isWorkingDay: false,
      reason: 'HOLIDAY',
      holidayName: 'Victory Day',
    });

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-16',
        records: [{ studentId: 'stu-1', status: 'ABSENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.absentCount).toBe(1);
    expect(res.absentNotificationDispatchedCount).toBe(0);
    expect(handleStudentAbsent).not.toHaveBeenCalled();
  });

  it('suppresses Absent SMS on a configured Weekly Off day (e.g. Friday)', async () => {
    const { service, handleStudentAbsent } = createService({
      isWorkingDay: false,
      reason: 'WEEKLY_OFF',
    });

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-11',
        records: [{ studentId: 'stu-1', status: 'ABSENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.absentNotificationDispatchedCount).toBe(0);
    expect(handleStudentAbsent).not.toHaveBeenCalled();
  });

  it('suppresses Absent SMS when a student is marked LEAVE on a working day', async () => {
    const { service, handleStudentAbsent } = createService({ isWorkingDay: true });

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-08',
        records: [{ studentId: 'stu-1', status: 'LEAVE' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.absentCount).toBe(0);
    expect(res.absentNotificationDispatchedCount).toBe(0);
    expect(handleStudentAbsent).not.toHaveBeenCalled();
  });

  it('dispatches Absent SMS on a normal working day when enableAbsentSms is true', async () => {
    const { service, handleStudentAbsent } = createService({ isWorkingDay: true }, true);

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-08',
        records: [{ studentId: 'stu-1', status: 'ABSENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.absentCount).toBe(1);
    expect(res.absentNotificationDispatchedCount).toBe(1);
    expect(handleStudentAbsent).toHaveBeenCalledTimes(1);
  });

  it('preserves existing LEAVE and suppresses SMS if another teacher accidentally marks ABSENT', async () => {
    const { service, handleStudentAbsent } = createService({ isWorkingDay: true }, true, {
      existingRecord: {
        id: 'rec-leave-1',
        studentId: 'stu-1',
        status: 'LEAVE',
        date: new Date('2026-12-08'),
        period: 'DAILY',
        isLocked: false,
        remarks: 'Approved sick leave',
      },
      dailyLeaveStudentIds: ['stu-1'],
    });

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-08',
        records: [{ studentId: 'stu-1', status: 'ABSENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.records[0]?.status).toBe('LEAVE');
    expect(res.absentCount).toBe(0);
    expect(res.absentNotificationDispatchedCount).toBe(0);
    expect(handleStudentAbsent).not.toHaveBeenCalled();
  });

  it('preserves LEAVE and suppresses SMS when a subject teacher marks ABSENT in PERIOD_1 for a student on DAILY LEAVE', async () => {
    const { service, handleStudentAbsent } = createService({ isWorkingDay: true }, true, {
      existingRecord: null,
      dailyLeaveStudentIds: ['stu-1'],
    });

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-08',
        period: 'PERIOD_1',
        records: [{ studentId: 'stu-1', status: 'ABSENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.records[0]?.status).toBe('LEAVE');
    expect(res.absentCount).toBe(0);
    expect(res.absentNotificationDispatchedCount).toBe(0);
    expect(handleStudentAbsent).not.toHaveBeenCalled();
  });

  it('dispatches Present SMS on a normal working day when enableAbsentSms is true', async () => {
    const { service, handleStudentPresent, handleStudentAbsent } = createService(
      { isWorkingDay: true },
      true,
    );

    const res = await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-08',
        records: [{ studentId: 'stu-1', status: 'PRESENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(res.records[0]?.status).toBe('PRESENT');
    expect(handleStudentPresent).toHaveBeenCalledTimes(1);
    expect(handleStudentAbsent).not.toHaveBeenCalled();
  });

  it('suppresses Present SMS on a holiday', async () => {
    const { service, handleStudentPresent } = createService(
      { isWorkingDay: false, reason: 'HOLIDAY', holidayName: 'Victory Day' },
      true,
    );

    await service.bulkMarkAttendance(
      't-1',
      {
        sectionId: 'sec-1',
        date: '2026-12-16',
        records: [{ studentId: 'stu-1', status: 'PRESENT' }],
      },
      PRINCIPAL_USER,
    );

    expect(handleStudentPresent).not.toHaveBeenCalled();
  });

  it('dispatches STUDENT_PRESENT templated SMS and falls back to sendSms if template is missing', async () => {
    const sendTemplatedSms = vi.fn().mockRejectedValueOnce(new NotFoundException('Not found'));
    const sendSms = vi.fn().mockResolvedValue({ id: 'sms-fallback-1' });
    const listener = new AttendanceEventListener({ sendTemplatedSms, sendSms } as any);

    await listener.handleStudentPresent(
      new StudentPresentEvent(
        't-1',
        'stu-1',
        'sec-1',
        '2026-12-08',
        'Abdur Rahman',
        '+8801711000001',
      ),
    );

    expect(sendTemplatedSms).toHaveBeenCalledWith(
      't-1',
      expect.objectContaining({
        recipient: '+8801711000001',
        templateCode: 'STUDENT_PRESENT',
        idempotencyKey: 'present_sms:t-1:stu-1:2026-12-08',
      }),
    );
    expect(sendSms).toHaveBeenCalledWith(
      't-1',
      expect.objectContaining({
        recipient: '+8801711000001',
        idempotencyKey: 'present_sms:t-1:stu-1:2026-12-08',
      }),
    );
  });
});
