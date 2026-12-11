import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { TimetableService } from '../services/timetable.service.js';
import { TimetableSolverService } from '../services/timetable-solver.service.js';
import { TimetableConstraintValidatorService } from '../services/timetable-constraint-validator.service.js';
import { SubstituteTeacherService } from '../services/substitute-teacher.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { DayOfWeek } from '../timetable.types.js';

describe('Academic Timetable & Scheduling Test Suite', () => {
  const tenantA = '11111111-1111-4111-a111-111111111111';
  const tenantB = '22222222-2222-4222-b222-222222222222';

  const teacherA = 'aaaa1111-aaaa-4aaa-aaaa-aaaaaaaaaaaa';
  const teacherB = 'bbbb2222-bbbb-4bbb-bbbb-bbbbbbbbbbbb';
  const teacherC = 'cccc3333-cccc-4ccc-cccc-cccccccccccc';

  const room1 = 'rrrr1111-rrrr-4rrr-rrrr-rrrrrrrrrrrr';
  const room2 = 'rrrr2222-rrrr-4rrr-rrrr-rrrrrrrrrrrr';

  const section1 = 'ssss1111-ssss-4sss-ssss-ssssssssssss';
  const section2 = 'ssss2222-ssss-4sss-ssss-ssssssssssss';

  const period1 = 'pppp1111-pppp-4ppp-pppp-pppppppppppp';
  const period2 = 'pppp2222-pppp-4ppp-pppp-pppppppppppp';

  const timetableId = 'tttt1111-tttt-4ttt-tttt-tttttttttttt';

  let mockDb: any;
  let mockTenantDb: any;
  let mockTeachersService: any;
  let mockStudentsService: any;
  let mockNotificationsService: any;

  let validatorService: TimetableConstraintValidatorService;
  let solverService: TimetableSolverService;
  let timetableService: TimetableService;
  let substituteService: SubstituteTeacherService;

  beforeEach(() => {
    mockDb = {
      timetableRoom: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      timetableShift: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
      },
      timetablePeriod: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
      },
      teacherAvailability: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      teachingLoad: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
      },
      timetable: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
      timetableSlot: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
        deleteMany: vi.fn(),
      },
      substituteTeacherAssignment: {
        findFirst: vi.fn(),
        findMany: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      timetableAuditLog: {
        create: vi.fn(),
      },
    };

    mockTenantDb = {
      run: vi.fn(async (tId: string, callback: any) => {
        return callback(mockDb);
      }),
    };

    mockTeachersService = {
      getTeacherById: vi.fn(),
      getTeacherByUserId: vi.fn(),
    };

    mockStudentsService = {
      getStudentById: vi.fn(),
    };

    mockNotificationsService = {
      sendSms: vi.fn().mockResolvedValue({ success: true }),
    };

    validatorService = new TimetableConstraintValidatorService();
    solverService = new TimetableSolverService(validatorService);
    timetableService = new TimetableService(
      mockTenantDb,
      solverService,
      validatorService,
      mockTeachersService,
      mockStudentsService,
      mockNotificationsService,
    );
    substituteService = new SubstituteTeacherService(
      mockTenantDb,
      mockTeachersService,
      mockNotificationsService,
    );
  });

  // ==========================================================================
  // 1. Hard Constraints & Conflict Prevention (Including Concurrency)
  // ==========================================================================

  describe('Hard Constraints Conflict Enforcement', () => {
    const adminPrincipal: AuthenticatedPrincipal = {
      userId: 'admin-1',
      tenantId: tenantA,
      role: 'ADMIN',
    };

    it('rejects adding a slot if the teacher is already booked in the same period', async () => {
      mockDb.timetable.findFirst.mockResolvedValue({ id: timetableId, tenantId: tenantA });

      // Teacher is already booked
      mockDb.timetableSlot.findFirst.mockImplementation(async ({ where }: any) => {
        if (
          where.teacherId === teacherA &&
          where.periodId === period1 &&
          where.dayOfWeek === 'SUNDAY'
        ) {
          return { id: 'existing-slot', teacherId: teacherA };
        }
        return null;
      });

      await expect(
        timetableService.addSlot(
          tenantA,
          timetableId,
          {
            dayOfWeek: 'SUNDAY',
            periodId: period1,
            sectionId: section2,
            teacherId: teacherA,
            roomId: room2,
            subjectId: 'sub-1',
            subjectName: 'English',
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects adding a slot if the room is already booked in the same period', async () => {
      mockDb.timetable.findFirst.mockResolvedValue({ id: timetableId, tenantId: tenantA });

      mockDb.timetableSlot.findFirst.mockImplementation(async ({ where }: any) => {
        if (where.roomId === room1 && where.periodId === period1 && where.dayOfWeek === 'SUNDAY') {
          return { id: 'existing-slot', roomId: room1 };
        }
        return null;
      });

      await expect(
        timetableService.addSlot(
          tenantA,
          timetableId,
          {
            dayOfWeek: 'SUNDAY',
            periodId: period1,
            sectionId: section2,
            teacherId: teacherB,
            roomId: room1,
            subjectId: 'sub-2',
            subjectName: 'Physics',
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects adding a slot if the section is already booked in the same period', async () => {
      mockDb.timetable.findFirst.mockResolvedValue({ id: timetableId, tenantId: tenantA });

      mockDb.timetableSlot.findFirst.mockImplementation(async ({ where }: any) => {
        if (
          where.sectionId === section1 &&
          where.periodId === period1 &&
          where.dayOfWeek === 'SUNDAY'
        ) {
          return { id: 'existing-slot', sectionId: section1 };
        }
        return null;
      });

      await expect(
        timetableService.addSlot(
          tenantA,
          timetableId,
          {
            dayOfWeek: 'SUNDAY',
            periodId: period1,
            sectionId: section1,
            teacherId: teacherB,
            roomId: room2,
            subjectId: 'sub-3',
            subjectName: 'Chemistry',
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(ConflictException);
    });

    it('rejects adding a slot if the teacher is marked unavailable in TeacherAvailability', async () => {
      mockDb.timetable.findFirst.mockResolvedValue({ id: timetableId, tenantId: tenantA });
      mockDb.timetableSlot.findFirst.mockResolvedValue(null);

      // Teacher A unavailable on Sunday Period 1
      mockDb.teacherAvailability.findFirst.mockResolvedValue({
        id: 'unavail-1',
        teacherId: teacherA,
        dayOfWeek: 'SUNDAY',
        isAvailable: false,
      });

      await expect(
        timetableService.addSlot(
          tenantA,
          timetableId,
          {
            dayOfWeek: 'SUNDAY',
            periodId: period1,
            sectionId: section1,
            teacherId: teacherA,
            roomId: room1,
            subjectId: 'sub-1',
            subjectName: 'Bangla',
          },
          adminPrincipal,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('simulates concurrent writes on same teacher/room: exactly one succeeds and one fails', async () => {
      mockDb.timetable.findFirst.mockResolvedValue({ id: timetableId, tenantId: tenantA });

      let slotInserted = false;
      mockDb.timetableSlot.findFirst.mockImplementation(async () => {
        if (slotInserted) return { id: 'already-inserted' };
        return null;
      });

      mockDb.timetableSlot.create.mockImplementation(async ({ data }: any) => {
        if (slotInserted) {
          // PostgreSQL duplicate key violation
          throw new ConflictException(
            'duplicate key value violates unique constraint "uq_timetable_slot_teacher"',
          );
        }
        slotInserted = true;
        return { id: 'slot-1', ...data };
      });

      const req1 = timetableService.addSlot(
        tenantA,
        timetableId,
        {
          dayOfWeek: 'MONDAY',
          periodId: period1,
          sectionId: section1,
          teacherId: teacherA,
          roomId: room1,
          subjectId: 'sub-1',
          subjectName: 'Math',
        },
        adminPrincipal,
      );

      const req2 = timetableService.addSlot(
        tenantA,
        timetableId,
        {
          dayOfWeek: 'MONDAY',
          periodId: period1,
          sectionId: section2,
          teacherId: teacherA,
          roomId: room2,
          subjectId: 'sub-2',
          subjectName: 'Higher Math',
        },
        adminPrincipal,
      );

      const results = await Promise.allSettled([req1, req2]);
      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
    });
  });

  // ==========================================================================
  // 2. Suggestion Engine: Solves Fixture Dataset with 0 Hard Violations
  // ==========================================================================

  describe('Suggestion Engine & Heuristic Solver', () => {
    it('generates a conflict-free draft timetable with zero hard violations on realistic fixture', async () => {
      const days: DayOfWeek[] = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY'];
      const periods = [
        { id: 'p1', periodNumber: 1, isBreak: false },
        { id: 'p2', periodNumber: 2, isBreak: false },
        { id: 'p3', periodNumber: 3, isBreak: false },
        { id: 'p4', periodNumber: 4, isBreak: false },
      ];
      const rooms = [
        { id: 'r1', name: 'Room 101', code: 'R101', roomType: 'CLASSROOM' },
        { id: 'r2', name: 'Room 102', code: 'R102', roomType: 'CLASSROOM' },
        { id: 'lab1', name: 'Physics Lab', code: 'PHY-LAB', roomType: 'LAB' },
      ];

      // Teaching loads:
      // Section A: Math (4 periods, Teacher 1), Physics (3 periods, Teacher 2), Physics Lab (2 consecutive periods, Teacher 2, requires lab)
      // Section B: Math (4 periods, Teacher 1), Bangla (3 periods, Teacher 3)
      const loads = [
        {
          id: 'l1',
          sectionId: 'sec-A',
          subjectId: 'math',
          subjectName: 'Mathematics',
          teacherId: 't1',
          weeklyPeriodsRequired: 4,
          consecutivePeriodsRequired: 1,
          requiresLabRoom: false,
        },
        {
          id: 'l2',
          sectionId: 'sec-A',
          subjectId: 'phy',
          subjectName: 'Physics',
          teacherId: 't2',
          weeklyPeriodsRequired: 3,
          consecutivePeriodsRequired: 1,
          requiresLabRoom: false,
        },
        {
          id: 'l3',
          sectionId: 'sec-A',
          subjectId: 'phy-lab',
          subjectName: 'Physics Practical',
          teacherId: 't2',
          weeklyPeriodsRequired: 2,
          consecutivePeriodsRequired: 2,
          requiresLabRoom: true,
        },
        {
          id: 'l4',
          sectionId: 'sec-B',
          subjectId: 'math',
          subjectName: 'Mathematics',
          teacherId: 't1',
          weeklyPeriodsRequired: 4,
          consecutivePeriodsRequired: 1,
          requiresLabRoom: false,
        },
        {
          id: 'l5',
          sectionId: 'sec-B',
          subjectId: 'ban',
          subjectName: 'Bangla',
          teacherId: 't3',
          weeklyPeriodsRequired: 3,
          consecutivePeriodsRequired: 1,
          requiresLabRoom: false,
        },
      ];

      const result = await solverService.solve(days, periods, rooms, loads);

      expect(result.success).toBe(true);
      expect(result.slots.length).toBe(16); // 4 + 3 + 2 + 4 + 3 = 16 slots placed
      expect(result.validationReport.isValid).toBe(true);
      expect(result.validationReport.hardViolations).toHaveLength(0);

      // Verify lab was placed in lab room
      const labSlots = result.slots.filter((s) => s.isLab);
      expect(labSlots).toHaveLength(2);
      expect(labSlots[0]!.roomId).toBe('lab1');
      expect(labSlots[1]!.roomId).toBe('lab1');

      // Verify the two lab slots are on the same day and contiguous
      expect(labSlots[0]!.dayOfWeek).toBe(labSlots[1]!.dayOfWeek);
      expect(labSlots[0]!.slotGroup).toBeDefined();
    });

    it('produces a clear diagnostic report when problem input is infeasible', async () => {
      const days: DayOfWeek[] = ['SUNDAY'];
      const periods = [{ id: 'p1', periodNumber: 1, isBreak: false }];
      const rooms = [{ id: 'r1', name: 'Room 1', code: 'R1', roomType: 'CLASSROOM' }];

      // Infeasible: Chemistry Practical requires LAB room, but only CLASSROOM exists
      const loads = [
        {
          id: 'l1',
          sectionId: 'sec-A',
          subjectId: 'chem-lab',
          subjectName: 'Chemistry Practical',
          teacherId: 't1',
          weeklyPeriodsRequired: 2,
          consecutivePeriodsRequired: 2,
          requiresLabRoom: true,
        },
      ];

      const result = await solverService.solve(days, periods, rooms, loads);

      expect(result.success).toBe(false);
      expect(result.unplacedRequirements.length).toBeGreaterThan(0);
      expect(result.unplacedRequirements[0]!.reason).toMatch(/No active LAB room available/i);
    });
  });

  // ==========================================================================
  // 3. Substitute Teacher Assignment & Availability Respect
  // ==========================================================================

  describe('Substitute Teacher Management', () => {
    it('suggests only teachers who are genuinely free and available during that period', async () => {
      // Teaching loads establish teacher pool
      mockDb.teachingLoad.findMany.mockResolvedValue([
        { teacherId: teacherA, subjectId: 'math' },
        { teacherId: teacherB, subjectId: 'phy' },
        { teacherId: teacherC, subjectId: 'math' },
      ]);

      // Teacher A is already teaching a class on Sunday Period 2 in published routine
      mockDb.timetableSlot.findMany.mockResolvedValue([{ teacherId: teacherA }]);

      // Teacher B is already assigned as a substitute on 2026-05-10 Period 2
      mockDb.substituteTeacherAssignment.findMany.mockResolvedValue([
        { substituteTeacherId: teacherB },
      ]);

      // Teacher C is free and available
      mockDb.teacherAvailability.findMany.mockResolvedValue([]);

      mockTeachersService.getTeacherById.mockImplementation(async (tId: string, id: string) => {
        if (id === teacherC) {
          return {
            id: teacherC,
            nameEn: 'Cynthia Islam',
            nameBn: 'সিন্থিয়া ইসলাম',
            designation: 'Lecturer',
            phone: '01700000000',
          };
        }
        return null;
      });

      const substitutes = await substituteService.findAvailableSubstitutes(tenantA, {
        date: '2026-05-10', // A Sunday
        periodId: period2,
        subjectId: 'math',
      });

      expect(substitutes).toHaveLength(1);
      expect(substitutes[0]!.teacherId).toBe(teacherC);
      expect(substitutes[0]!.isSameSubject).toBe(true);
    });

    it('rejects substitute assignment if the substitute teacher is already occupied', async () => {
      mockDb.timetableSlot.findFirst.mockResolvedValue({
        id: 'slot-1',
        timetableId,
        periodId: period1,
        sectionId: section1,
        roomId: room1,
        teacherId: teacherA,
        subjectName: 'Mathematics',
        period: { name: 'Period 1' },
        room: { name: 'Room 101' },
      });

      // Teacher B is already teaching in regular routine
      mockDb.timetableSlot.findFirst.mockImplementation(async ({ where }: any) => {
        if (where.teacherId === teacherB && where.periodId === period1) {
          return { id: 'other-slot', teacherId: teacherB };
        }
        return {
          id: 'slot-1',
          timetableId,
          periodId: period1,
          sectionId: section1,
          roomId: room1,
          teacherId: teacherA,
          subjectName: 'Mathematics',
          period: { name: 'Period 1' },
          room: { name: 'Room 101' },
        };
      });

      const principal: AuthenticatedPrincipal = {
        userId: 'admin-1',
        tenantId: tenantA,
        role: 'ADMIN',
      };

      await expect(
        substituteService.assignSubstituteTeacher(
          tenantA,
          {
            timetableSlotId: 'slot-1',
            date: '2026-05-10',
            substituteTeacherId: teacherB,
            reason: 'Teacher A on sick leave',
          },
          principal,
        ),
      ).rejects.toThrow(ConflictException);
    });
  });

  // ==========================================================================
  // 4. Scoped Views & IDOR Protection
  // ==========================================================================

  describe('Authorization & Scoped Routine Views', () => {
    it('blocks a teacher from viewing another teacher schedule', async () => {
      const teacherAPrincipal: AuthenticatedPrincipal = {
        userId: teacherA,
        tenantId: tenantA,
        role: 'TEACHER',
      };

      mockTeachersService.getTeacherByUserId.mockResolvedValue({ id: teacherA });

      // Teacher A attempts to view Teacher B schedule
      await expect(
        timetableService.getTeacherRoutine(tenantA, teacherB, teacherAPrincipal),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows a teacher to view their own schedule', async () => {
      const teacherAPrincipal: AuthenticatedPrincipal = {
        userId: teacherA,
        tenantId: tenantA,
        role: 'TEACHER',
      };

      mockTeachersService.getTeacherByUserId.mockResolvedValue({ id: teacherA });

      mockDb.timetableSlot.findMany.mockResolvedValue([
        { id: 's1', teacherId: teacherA, dayOfWeek: 'SUNDAY', period: { periodNumber: 1 } },
      ]);

      const routine = await timetableService.getTeacherRoutine(
        tenantA,
        teacherA,
        teacherAPrincipal,
      );
      expect(routine).toHaveLength(1);
      expect(routine[0]!.id).toBe('s1');
    });

    it('allows admin or principal to view any teacher schedule', async () => {
      const adminPrincipal: AuthenticatedPrincipal = {
        userId: 'admin-user',
        tenantId: tenantA,
        role: 'ADMIN',
      };

      mockDb.timetableSlot.findMany.mockResolvedValue([
        { id: 's2', teacherId: teacherB, dayOfWeek: 'MONDAY', period: { periodNumber: 2 } },
      ]);

      const routine = await timetableService.getTeacherRoutine(tenantA, teacherB, adminPrincipal);
      expect(routine).toHaveLength(1);
      expect(routine[0]!.id).toBe('s2');
    });
  });

  // ==========================================================================
  // 5. Multi-Tenant Isolation
  // ==========================================================================

  describe('Multi-Tenant Isolation Protection', () => {
    it('strictly isolates timetables and slots across tenants', async () => {
      mockDb.timetable.findFirst.mockImplementation(async ({ where }: any) => {
        if (where.tenantId === tenantA && where.id === 'tt-tenant-a') {
          return { id: 'tt-tenant-a', tenantId: tenantA, slots: [] };
        }
        return null;
      });

      await expect(timetableService.getTimetableById(tenantB, 'tt-tenant-a')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('blocks deleting a PUBLISHED timetable and allows deleting a DRAFT timetable', async () => {
      mockDb.timetable.findFirst.mockImplementation(async ({ where }: any) => {
        if (where.tenantId === tenantA && where.id === 'tt-pub') {
          return { id: 'tt-pub', tenantId: tenantA, status: 'PUBLISHED' };
        }
        if (where.tenantId === tenantA && where.id === 'tt-draft') {
          return { id: 'tt-draft', tenantId: tenantA, status: 'DRAFT' };
        }
        return null;
      });
      mockDb.timetable.delete = vi.fn().mockResolvedValue({ id: 'tt-draft' });

      await expect(timetableService.deleteTimetable(tenantA, 'tt-pub')).rejects.toThrow(
        BadRequestException,
      );
      await expect(timetableService.deleteTimetable(tenantB, 'tt-draft')).rejects.toThrow(
        NotFoundException,
      );

      const res = await timetableService.deleteTimetable(tenantA, 'tt-draft');
      expect(res.success).toBe(true);
    });

    it('enriches slot labels cleanly in getTimetableById and supports cancelling substitute assignments', async () => {
      mockDb.section = {
        findMany: vi.fn().mockResolvedValue([{ id: section1, name: 'Class 9 - A' }]),
      };
      mockDb.subject = {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { id: 'sub-1', name: 'Physics', nameEn: 'Physics', nameBn: 'পদার্থবিজ্ঞান' },
          ]),
      };
      mockDb.teacher = {
        findMany: vi
          .fn()
          .mockResolvedValue([
            { id: teacherA, nameEn: 'Rahim Sir', nameBn: 'রহিম স্যার', designation: 'Lecturer' },
          ]),
      };
      mockDb.timetable.findFirst.mockResolvedValue({
        id: 'tt-enriched',
        tenantId: tenantA,
        slots: [
          {
            id: 'slot-e1',
            sectionId: section1,
            subjectId: 'sub-1',
            teacherId: teacherA,
            subjectName: 'Physics',
          },
        ],
      });

      const details = await timetableService.getTimetableById(tenantA, 'tt-enriched');
      expect(details.slots[0]?.section?.name).toBe('Class 9 - A');
      expect(details.slots[0]?.subject?.nameBn).toBe('পদার্থবিজ্ঞান');
      expect(details.slots[0]?.teacher?.nameBn).toBe('রহিম স্যার');

      mockDb.substituteTeacherAssignment.findFirst.mockResolvedValue({
        id: 'sub-assign-1',
        tenantId: tenantA,
        slot: { timetableId },
      });
      mockDb.substituteTeacherAssignment.update.mockResolvedValue({
        id: 'sub-assign-1',
        status: 'CANCELLED',
      });

      const cancelled = await substituteService.cancelSubstitute(tenantA, 'sub-assign-1', {
        userId: 'principal-1',
        tenantId: tenantA,
        role: 'PRINCIPAL',
      });
      expect(cancelled.status).toBe('CANCELLED');
    });
  });
});
