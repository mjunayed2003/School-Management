import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { AcademicService } from './academic.service.js';
import { RoutineService } from './routine.service.js';
import { SyllabusService } from './syllabus.service.js';
import { PrismaService } from '../database/prisma.service.js';

describe('Core Academic Management Unit Tests', () => {
  let prismaMock: any;

  beforeEach(() => {
    prismaMock = {
      raw: {
        academicSession: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          updateMany: vi.fn(),
        },
        shift: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
        },
        class: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
        },
        section: {
          findFirst: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        group: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
        },
        subject: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
        },
        classSubject: {
          findFirst: vi.fn(),
          create: vi.fn(),
        },
        classRoutine: {
          findMany: vi.fn(),
          findFirst: vi.fn(),
          create: vi.fn(),
          delete: vi.fn(),
        },
        syllabusChapter: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
        },
        lessonPlan: {
          findFirst: vi.fn(),
          findMany: vi.fn(),
          create: vi.fn(),
          update: vi.fn(),
          count: vi.fn(),
        },
      },
    };
  });

  describe('AcademicService', () => {
    let service: AcademicService;

    beforeEach(() => {
      service = new AcademicService(prismaMock as unknown as PrismaService);
    });

    it('should uncheck previous current sessions when creating a current session', async () => {
      prismaMock.raw.academicSession.findFirst.mockResolvedValue(null);
      prismaMock.raw.academicSession.create.mockResolvedValue({
        id: 'sess-2026',
        name: '2026',
        isCurrent: true,
      });

      const res = await service.createSession('school-1', {
        name: '2026',
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        isCurrent: true,
      });

      expect(prismaMock.raw.academicSession.updateMany).toHaveBeenCalledWith({
        where: { schoolId: 'school-1', isCurrent: true },
        data: { isCurrent: false },
      });
      expect(res.name).toBe('2026');
    });

    it('should throw ConflictException on duplicate class name', async () => {
      prismaMock.raw.class.findFirst.mockResolvedValue({ id: 'c-1', name: 'Class 8' });

      await expect(
        service.createClass('school-1', { name: 'Class 8' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('RoutineService - Smart Conflict Detection (Red Alert)', () => {
    let service: RoutineService;

    beforeEach(() => {
      service = new RoutineService(prismaMock as unknown as PrismaService);
    });

    it('should throw ConflictException when teacher has overlapping schedule', async () => {
      prismaMock.raw.classRoutine.findMany.mockResolvedValue([
        {
          id: 'r-existing',
          schoolId: 'school-1',
          sessionId: 'sess-1',
          teacherId: 'teacher-1',
          dayOfWeek: 'MONDAY',
          startTime: '09:00',
          endTime: '09:45',
          roomNo: '101',
          class: { name: 'Class 8' },
          section: { name: 'Section A' },
          subject: { name: 'Mathematics' },
          teacher: { id: 'teacher-1', firstName: 'Mohammad', lastName: 'Ali' },
        },
      ]);

      await expect(
        service.createRoutineItem('school-1', {
          sessionId: 'sess-1',
          classId: 'c-9',
          sectionId: 'sec-9b',
          subjectId: 'sub-phy',
          teacherId: 'teacher-1',
          dayOfWeek: 'MONDAY',
          startTime: '09:30', // overlaps with 09:00 - 09:45!
          endTime: '10:15',
          roomNo: '202',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should throw ConflictException when room is already occupied at that time', async () => {
      prismaMock.raw.classRoutine.findMany.mockResolvedValue([
        {
          id: 'r-existing',
          schoolId: 'school-1',
          sessionId: 'sess-1',
          teacherId: 'teacher-other',
          dayOfWeek: 'MONDAY',
          startTime: '09:00',
          endTime: '09:45',
          roomNo: 'Lab-1',
          class: { name: 'Class 9' },
          section: { name: 'Section A' },
          subject: { name: 'Chemistry' },
          teacher: { id: 'teacher-other', firstName: 'Karim', lastName: 'Khan' },
        },
      ]);

      await expect(
        service.createRoutineItem('school-1', {
          sessionId: 'sess-1',
          classId: 'c-10',
          sectionId: 'sec-10a',
          subjectId: 'sub-bio',
          teacherId: 'teacher-2', // different teacher, but SAME room!
          dayOfWeek: 'MONDAY',
          startTime: '09:15',
          endTime: '10:00',
          roomNo: 'Lab-1',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('should successfully create routine item when no conflict exists', async () => {
      prismaMock.raw.classRoutine.findMany.mockResolvedValue([]);
      prismaMock.raw.classRoutine.create.mockResolvedValue({
        id: 'r-new',
        startTime: '10:00',
        endTime: '10:45',
      });

      const item = await service.createRoutineItem('school-1', {
        sessionId: 'sess-1',
        classId: 'c-8',
        sectionId: 'sec-8a',
        subjectId: 'sub-eng',
        teacherId: 'teacher-1',
        dayOfWeek: 'SUNDAY',
        startTime: '10:00',
        endTime: '10:45',
        roomNo: '105',
      });

      expect(item.id).toBe('r-new');
    });
  });

  describe('SyllabusService - Progress Tracker', () => {
    let service: SyllabusService;

    beforeEach(() => {
      service = new SyllabusService(prismaMock as unknown as PrismaService);
    });

    it('should auto-mark chapter completed when all lesson plans are finished', async () => {
      prismaMock.raw.lessonPlan.findFirst.mockResolvedValue({
        id: 'lp-1',
        chapterId: 'chap-1',
        schoolId: 'school-1',
      });
      prismaMock.raw.lessonPlan.update.mockResolvedValue({
        id: 'lp-1',
        status: 'COMPLETED',
      });
      prismaMock.raw.lessonPlan.count.mockResolvedValue(0); // 0 remaining incomplete

      await service.completeLessonPlan('school-1', 'lp-1', {
        status: 'COMPLETED',
        teacherRemarks: 'Finished Chapter 1 completely',
      });

      expect(prismaMock.raw.syllabusChapter.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'chap-1' },
          data: expect.objectContaining({ isCompleted: true }),
        }),
      );
    });

    it('should calculate principal progress dashboard percentages accurately', async () => {
      prismaMock.raw.syllabusChapter.findMany.mockResolvedValue([
        {
          id: 'ch-1',
          classId: 'c-9',
          subjectId: 'sub-phy',
          isCompleted: true,
          class: { id: 'c-9', name: 'Class 9' },
          subject: { id: 'sub-phy', name: 'Physics', code: '126' },
          lessonPlans: [{ status: 'COMPLETED' }, { status: 'COMPLETED' }],
        },
        {
          id: 'ch-2',
          classId: 'c-9',
          subjectId: 'sub-phy',
          isCompleted: false,
          class: { id: 'c-9', name: 'Class 9' },
          subject: { id: 'sub-phy', name: 'Physics', code: '126' },
          lessonPlans: [{ status: 'PLANNED', plannedDate: new Date('2025-01-01') }], // delayed
        },
      ]);

      const dashboard = await service.getProgressDashboard('school-1');
      expect(dashboard.totalSubjectsTracked).toBe(1);
      expect(dashboard.subjects[0].totalChapters).toBe(2);
      expect(dashboard.subjects[0].completedChapters).toBe(1);
      expect(dashboard.subjects[0].completionPercentage).toBe(50);
      expect(dashboard.overallProgressPercentage).toBe(50);
    });
  });
});
