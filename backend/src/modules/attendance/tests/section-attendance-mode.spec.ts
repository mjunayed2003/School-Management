import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { StudentAttendanceService } from '../services/student-attendance.service.js';

const TENANT_ID = '11111111-1111-4111-8111-111111111111';
const SECTION_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT_ID = '33333333-3333-4333-8333-333333333333';
const MATH_SUBJECT_ID = '44444444-4444-4444-8444-444444444444';
const ENGLISH_SUBJECT_ID = '55555555-5555-4555-8555-555555555555';

const teacherAPrincipal: AuthenticatedPrincipal = {
  userId: 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  tenantId: TENANT_ID,
  role: 'TEACHER',
  permissions: ['attendance.mark', 'attendance.read'],
  email: 'teacher-a@test.local',
};

const teacherBPrincipal: AuthenticatedPrincipal = {
  userId: 'bbbbbbb2-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  tenantId: TENANT_ID,
  role: 'TEACHER',
  permissions: ['attendance.mark', 'attendance.read'],
  email: 'teacher-b@test.local',
};

const principalAdmin: AuthenticatedPrincipal = {
  userId: 'ccccccc3-cccc-4ccc-8ccc-cccccccccccc',
  tenantId: TENANT_ID,
  role: 'PRINCIPAL',
  permissions: ['attendance.mark', 'attendance.read', 'academic.manage'],
  email: 'principal@test.local',
};

function createService(opts: {
  attendanceMode: 'DAILY' | 'SUBJECT_WISE';
  assignedSections?: string[];
  assignedSubjects?: string[];
  existingDailyMarkerId?: string | null;
}) {
  const txMock = {
    section: {
      findFirst: vi.fn().mockResolvedValue({
        id: SECTION_ID,
        tenantId: TENANT_ID,
        attendanceMode: opts.attendanceMode,
      }),
    },
    studentAttendanceRecord: {
      findFirst: vi
        .fn()
        .mockResolvedValue(
          opts.existingDailyMarkerId ? { markedById: opts.existingDailyMarkerId } : null,
        ),
      findMany: vi.fn().mockResolvedValue([]),
      findUnique: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
        id: '99999999-9999-4999-8999-999999999999',
        ...data,
        isLocked: false,
      })),
    },
  };

  const tenantDb = {
    run: vi
      .fn()
      .mockImplementation(async (_tid: string, fn: (tx: typeof txMock) => unknown) => fn(txMock)),
  };

  const auditService = { record: vi.fn().mockResolvedValue(undefined) };
  const configService = { get: vi.fn() };
  const calendarService = {
    getOrCreateSettings: vi.fn().mockResolvedValue({ enableAbsentSms: false }),
    checkDateWorkingDay: vi.fn().mockResolvedValue({ isWorkingDay: true }),
  };
  const lockService = {
    assertCanModifyRecord: vi.fn().mockResolvedValue(undefined),
  };
  const eventListener = {
    handleStudentAbsent: vi.fn().mockResolvedValue(undefined),
  };
  const teachersPublicService = {
    getTeacherAssignedSectionIds: vi.fn().mockResolvedValue(opts.assignedSections ?? [SECTION_ID]),
    getTeacherAssignedSubjectIdsForSection: vi
      .fn()
      .mockResolvedValue(opts.assignedSubjects ?? [MATH_SUBJECT_ID]),
    getClassTeacherSectionId: vi.fn().mockResolvedValue(null),
  };

  const service = new StudentAttendanceService(
    tenantDb as never,
    auditService as never,
    configService as never,
    calendarService as never,
    lockService as never,
    eventListener as never,
    teachersPublicService as never,
  );

  return { service, txMock };
}

describe('StudentAttendanceService — Per-Section DAILY vs SUBJECT_WISE mode', () => {
  it('SUBJECT_WISE: allows teacher to mark attendance for their assigned subject', async () => {
    const { service } = createService({
      attendanceMode: 'SUBJECT_WISE',
      assignedSections: [SECTION_ID],
      assignedSubjects: [MATH_SUBJECT_ID],
    });

    const result = await service.bulkMarkAttendance(
      TENANT_ID,
      {
        sectionId: SECTION_ID,
        date: '2026-12-07',
        period: `SUBJECT:${MATH_SUBJECT_ID}`,
        records: [{ studentId: STUDENT_ID, status: 'PRESENT' }],
      },
      teacherAPrincipal,
    );

    expect(result.markedCount).toBe(1);
    expect(result.records[0]?.period).toBe(`SUBJECT:${MATH_SUBJECT_ID}`);
  });

  it('SUBJECT_WISE: blocks teacher from marking attendance for an unassigned subject (403)', async () => {
    const { service } = createService({
      attendanceMode: 'SUBJECT_WISE',
      assignedSections: [SECTION_ID],
      assignedSubjects: [MATH_SUBJECT_ID],
    });

    await expect(
      service.bulkMarkAttendance(
        TENANT_ID,
        {
          sectionId: SECTION_ID,
          date: '2026-12-07',
          period: `SUBJECT:${ENGLISH_SUBJECT_ID}`,
          records: [{ studentId: STUDENT_ID, status: 'PRESENT' }],
        },
        teacherAPrincipal,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('SUBJECT_WISE: rejects DAILY period when section requires subject-wise attendance (400)', async () => {
    const { service } = createService({
      attendanceMode: 'SUBJECT_WISE',
      assignedSections: [SECTION_ID],
      assignedSubjects: [MATH_SUBJECT_ID],
    });

    await expect(
      service.bulkMarkAttendance(
        TENANT_ID,
        {
          sectionId: SECTION_ID,
          date: '2026-12-07',
          period: 'DAILY',
          records: [{ studentId: STUDENT_ID, status: 'PRESENT' }],
        },
        teacherAPrincipal,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('SUBJECT_WISE: allows Principal to mark any subject in the section', async () => {
    const { service } = createService({
      attendanceMode: 'SUBJECT_WISE',
      assignedSections: [],
      assignedSubjects: [],
    });

    const result = await service.bulkMarkAttendance(
      TENANT_ID,
      {
        sectionId: SECTION_ID,
        date: '2026-12-07',
        period: `SUBJECT:${ENGLISH_SUBJECT_ID}`,
        records: [{ studentId: STUDENT_ID, status: 'PRESENT' }],
      },
      principalAdmin,
    );

    expect(result.markedCount).toBe(1);
  });

  it('DAILY: allows any assigned teacher to take single daily attendance', async () => {
    const { service } = createService({
      attendanceMode: 'DAILY',
      assignedSections: [SECTION_ID],
      existingDailyMarkerId: null,
    });

    const result = await service.bulkMarkAttendance(
      TENANT_ID,
      {
        sectionId: SECTION_ID,
        date: '2026-12-07',
        period: 'DAILY',
        records: [{ studentId: STUDENT_ID, status: 'PRESENT' }],
      },
      teacherAPrincipal,
    );

    expect(result.markedCount).toBe(1);
  });

  it('DAILY: prevents a second different teacher from overwriting already-taken daily attendance (409)', async () => {
    const { service } = createService({
      attendanceMode: 'DAILY',
      assignedSections: [SECTION_ID],
      existingDailyMarkerId: teacherAPrincipal.userId,
    });

    await expect(
      service.bulkMarkAttendance(
        TENANT_ID,
        {
          sectionId: SECTION_ID,
          date: '2026-12-07',
          period: 'DAILY',
          records: [{ studentId: STUDENT_ID, status: 'ABSENT' }],
        },
        teacherBPrincipal,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('DAILY: rejects SUBJECT:<id> period on a DAILY section (400)', async () => {
    const { service } = createService({
      attendanceMode: 'DAILY',
      assignedSections: [SECTION_ID],
    });

    await expect(
      service.bulkMarkAttendance(
        TENANT_ID,
        {
          sectionId: SECTION_ID,
          date: '2026-12-07',
          period: `SUBJECT:${MATH_SUBJECT_ID}`,
          records: [{ studentId: STUDENT_ID, status: 'PRESENT' }],
        },
        teacherAPrincipal,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
