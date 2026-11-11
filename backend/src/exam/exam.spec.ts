import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ExamService } from './exam.service.js';

describe('Phase 6: Examination, Grading & Result Processing Unit Tests', () => {
  let prismaMock: any;
  let examService: ExamService;

  beforeEach(() => {
    prismaMock = {
      raw: {
        examTerm: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
        },
        gradeScale: {
          create: vi.fn(),
          deleteMany: vi.fn(),
          findMany: vi.fn(),
        },
        examSchedule: {
          create: vi.fn(),
        },
        examMarkDistribution: {
          create: vi.fn(),
          update: vi.fn(),
          findUnique: vi.fn(),
        },
        examMark: {
          create: vi.fn(),
          update: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
        },
        studentEnrollment: {
          findMany: vi.fn(),
        },
        studentOptionalSubject: {
          findMany: vi.fn(),
        },
        processedResult: {
          create: vi.fn(),
          update: vi.fn(),
          findUnique: vi.fn(),
          findMany: vi.fn(),
        },
        examSeatPlan: {
          create: vi.fn(),
          deleteMany: vi.fn(),
        },
        student: {
          findFirst: vi.fn(),
        },
        $transaction: vi.fn((callback) => callback(prismaMock.raw)),
      },
    };

    examService = new ExamService(prismaMock as any);
  });

  describe('Exam Term & Grade Scale Setup', () => {
    it('creates an exam term with weightage', async () => {
      prismaMock.raw.examTerm.create.mockResolvedValue({
        id: 'term-1',
        schoolId: 'school-1',
        sessionId: 'session-2026',
        name: 'Half-Yearly Examination',
        weightage: 50.0,
        status: 'UPCOMING',
      });

      const term = await examService.createTerm('school-1', {
        sessionId: 'session-2026',
        name: 'Half-Yearly Examination',
        startDate: '2026-06-01',
        endDate: '2026-06-15',
        weightage: 50,
      });

      expect(term.id).toBe('term-1');
      expect(prismaMock.raw.examTerm.create).toHaveBeenCalled();
    });

    it('locks exam marks and prevents subsequent edits', async () => {
      prismaMock.raw.examTerm.findFirst.mockResolvedValue({
        id: 'term-1',
        schoolId: 'school-1',
        isMarksLocked: true,
      });

      await expect(
        examService.enterExamMarks('school-1', 'teacher-1', {
          termId: 'term-1',
          classId: 'class-6',
          sectionId: 'sec-1',
          subjectId: 'sub-bangla',
          marks: [{ studentId: 'stu-1', cqMarks: 50 }],
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Component-Wise Marks Entry & Separate Pass Rules', () => {
    it('marks student failed if CQ is below pass mark despite high overall total', async () => {
      prismaMock.raw.examTerm.findFirst.mockResolvedValue({
        id: 'term-1',
        schoolId: 'school-1',
        isMarksLocked: false,
      });

      // Distribution: CQ max 70, pass 23. MCQ max 30, pass 10.
      prismaMock.raw.examMarkDistribution.findUnique.mockResolvedValue({
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        isPassSeparate: true,
      });

      prismaMock.raw.gradeScale.findMany.mockResolvedValue([]);
      prismaMock.raw.examMark.findUnique.mockResolvedValue(null);
      prismaMock.raw.examMark.create.mockResolvedValue({ id: 'mark-1' });

      // Student gets CQ 20 (FAIL < 23) and MCQ 25 (PASS). Total = 45.
      const res = await examService.enterExamMarks('school-1', 'teacher-1', {
        termId: 'term-1',
        classId: 'class-6',
        sectionId: 'sec-1',
        subjectId: 'sub-bangla',
        marks: [
          {
            studentId: 'stu-1',
            cqMarks: 20, // Failed CQ
            mcqMarks: 25,
          },
        ],
      });

      expect(res.success).toBe(true);
      expect(prismaMock.raw.examMark.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isPassed: false,
            gradePoint: 0.0,
            letterGrade: 'F',
            totalMarks: 45,
          }),
        }),
      );
    });

    it('marks student passed with correct grade if both CQ and MCQ pass', async () => {
      prismaMock.raw.examTerm.findFirst.mockResolvedValue({
        id: 'term-1',
        schoolId: 'school-1',
        isMarksLocked: false,
      });

      prismaMock.raw.examMarkDistribution.findUnique.mockResolvedValue({
        cqMax: 70,
        cqPass: 23,
        mcqMax: 30,
        mcqPass: 10,
        isPassSeparate: true,
      });

      prismaMock.raw.gradeScale.findMany.mockResolvedValue([]);
      prismaMock.raw.examMark.findUnique.mockResolvedValue(null);
      prismaMock.raw.examMark.create.mockResolvedValue({ id: 'mark-2' });

      // Student gets CQ 55, MCQ 27. Total = 82 (A+, 5.0)
      const res = await examService.enterExamMarks('school-1', 'teacher-1', {
        termId: 'term-1',
        classId: 'class-6',
        sectionId: 'sec-1',
        subjectId: 'sub-bangla',
        marks: [
          {
            studentId: 'stu-2',
            cqMarks: 55,
            mcqMarks: 27,
          },
        ],
      });

      expect(res.success).toBe(true);
      expect(prismaMock.raw.examMark.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            isPassed: true,
            gradePoint: 5.0,
            letterGrade: 'A+',
            totalMarks: 82,
          }),
        }),
      );
    });
  });

  describe('Bangladesh 4th Subject GPA Engine & Class Result Processing', () => {
    it('applies 4th subject bonus points (>2.0) and caps GPA at 5.00', async () => {
      prismaMock.raw.examTerm.findFirst.mockResolvedValue({
        id: 'term-1',
        schoolId: 'school-1',
        sessionId: 'session-2026',
      });

      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          sectionId: 'sec-A',
          student: { id: 'stu-1', firstName: 'Sadman', lastName: 'Sakib' },
        },
      ]);

      // 4th subject is Higher Math
      prismaMock.raw.studentOptionalSubject.findMany.mockResolvedValue([
        { studentId: 'stu-1', subjectId: 'sub-higher-math' },
      ]);

      // Student has:
      // Bangla: GP 5.0 (compulsory)
      // English: GP 5.0 (compulsory)
      // General Math: GP 4.0 (compulsory)
      // Higher Math (4th sub): GP 4.0 -> Bonus = 4.0 - 2.0 = 2.0 points.
      // Sum compulsory GP = 5 + 5 + 4 = 14.
      // Total with bonus = 14 + 2 = 16.
      // Number of compulsory = 3.
      // GPA = 16 / 3 = 5.33 -> capped at 5.00 (A+)
      prismaMock.raw.examMark.findMany.mockResolvedValue([
        { studentId: 'stu-1', subjectId: 'sub-bangla', totalMarks: 85, gradePoint: 5.0, isPassed: true },
        { studentId: 'stu-1', subjectId: 'sub-english', totalMarks: 82, gradePoint: 5.0, isPassed: true },
        { studentId: 'stu-1', subjectId: 'sub-math', totalMarks: 75, gradePoint: 4.0, isPassed: true },
        { studentId: 'stu-1', subjectId: 'sub-higher-math', totalMarks: 72, gradePoint: 4.0, isPassed: true },
      ]);

      prismaMock.raw.processedResult.findUnique.mockResolvedValue(null);
      prismaMock.raw.processedResult.create.mockResolvedValue({ id: 'res-1' });

      const processRes = await examService.processClassResults('school-1', {
        termId: 'term-1',
        classId: 'class-9',
      });

      expect(processRes.success).toBe(true);
      expect(processRes.passedCount).toBe(1);
      expect(prismaMock.raw.processedResult.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            gpa: 5.0,
            letterGrade: 'A+',
            isPassed: true,
            classRank: 1,
            sectionRank: 1,
          }),
        }),
      );
    });

    it('does not fail student if 4th subject is failed, but fails if compulsory subject is failed', async () => {
      prismaMock.raw.examTerm.findFirst.mockResolvedValue({
        id: 'term-1',
        schoolId: 'school-1',
        sessionId: 'session-2026',
      });

      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        {
          studentId: 'stu-opt-fail',
          sectionId: 'sec-A',
          student: { id: 'stu-opt-fail', firstName: 'Student', lastName: 'One' },
        },
        {
          studentId: 'stu-comp-fail',
          sectionId: 'sec-A',
          student: { id: 'stu-comp-fail', firstName: 'Student', lastName: 'Two' },
        },
      ]);

      prismaMock.raw.studentOptionalSubject.findMany.mockResolvedValue([
        { studentId: 'stu-opt-fail', subjectId: 'sub-higher-math' },
      ]);

      prismaMock.raw.examMark.findMany.mockResolvedValue([
        // Student 1: passes compulsory, fails 4th subject
        { studentId: 'stu-opt-fail', subjectId: 'sub-bangla', totalMarks: 65, gradePoint: 3.5, isPassed: true },
        { studentId: 'stu-opt-fail', subjectId: 'sub-english', totalMarks: 60, gradePoint: 3.5, isPassed: true },
        { studentId: 'stu-opt-fail', subjectId: 'sub-higher-math', totalMarks: 25, gradePoint: 0.0, isPassed: false },

        // Student 2: fails compulsory subject
        { studentId: 'stu-comp-fail', subjectId: 'sub-bangla', totalMarks: 25, gradePoint: 0.0, isPassed: false },
        { studentId: 'stu-comp-fail', subjectId: 'sub-english', totalMarks: 80, gradePoint: 5.0, isPassed: true },
      ]);

      prismaMock.raw.processedResult.findUnique.mockResolvedValue(null);
      prismaMock.raw.processedResult.create.mockResolvedValue({});

      const processRes = await examService.processClassResults('school-1', {
        termId: 'term-1',
        classId: 'class-9',
      });

      expect(processRes.passedCount).toBe(1); // stu-opt-fail passed!
      expect(processRes.failedCount).toBe(1); // stu-comp-fail failed!

      // Verify stu-opt-fail result
      expect(prismaMock.raw.processedResult.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            studentId: 'stu-opt-fail',
            isPassed: true,
            gpa: 3.5,
          }),
        }),
      );

      // Verify stu-comp-fail result
      expect(prismaMock.raw.processedResult.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            studentId: 'stu-comp-fail',
            isPassed: false,
            gpa: 0.0,
            letterGrade: 'F',
          }),
        }),
      );
    });
  });

  describe('Tabulation Sheet & Exam Seat Plan', () => {
    it('generates broadsheet tabulation sheet with subject breakdown', async () => {
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          rollNumber: 1,
          student: { firstName: 'Rahim', lastName: 'Uddin', studentId: 'STD-01' },
        },
      ]);

      prismaMock.raw.examMark.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          cqMarks: 60,
          mcqMarks: 25,
          totalMarks: 85,
          gradePoint: 5.0,
          letterGrade: 'A+',
          isPassed: true,
          subject: { code: '101', name: 'Bangla' },
        },
      ]);

      prismaMock.raw.processedResult.findMany.mockResolvedValue([
        {
          studentId: 'stu-1',
          totalMarks: 85,
          gpa: 5.0,
          letterGrade: 'A+',
          isPassed: true,
          classRank: 1,
          sectionRank: 1,
        },
      ]);

      const tabSheet = await examService.getTabulationSheet('school-1', 'term-1', 'class-6', 'sec-1');

      expect(tabSheet.totalStudents).toBe(1);
      expect(tabSheet.rows[0].studentId).toBe('STD-01');
      expect(tabSheet.rows[0].gpa).toBe(5.0);
      expect(tabSheet.rows[0].subjects[0].subjectName).toBe('Bangla');
    });

    it('generates exam hall seat plan sequentially across rooms', async () => {
      prismaMock.raw.studentEnrollment.findMany.mockResolvedValue([
        { studentId: 'stu-1', rollNumber: 1 },
        { studentId: 'stu-2', rollNumber: 2 },
        { studentId: 'stu-3', rollNumber: 3 },
      ]);

      prismaMock.raw.examSeatPlan.deleteMany.mockResolvedValue({});
      prismaMock.raw.examSeatPlan.create.mockResolvedValue({ id: 'sp-1' });

      const planRes = await examService.generateSeatPlan('school-1', {
        termId: 'term-1',
        classId: 'class-6',
        rooms: [
          { roomNo: 'Room-101', capacity: 2 },
          { roomNo: 'Room-102', capacity: 2 },
        ],
      });

      expect(planRes.totalSeatsAllocated).toBe(3);
      expect(prismaMock.raw.examSeatPlan.create).toHaveBeenCalledTimes(3);
    });
  });
});
