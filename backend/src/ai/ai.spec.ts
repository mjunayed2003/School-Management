import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AiService } from './ai.service.js';
import { GeminiService } from './gemini.service.js';
import { ConfigService } from '@nestjs/config';
import { NotFoundException } from '@nestjs/common';

describe('AiService', () => {
  let aiService: AiService;
  let geminiService: GeminiService;

  const schoolId = 'test-school-100';
  const userId = 'teacher-user-100';

  const mockPrisma: any = {
    class: {
      findFirst: vi.fn(),
    },
    subject: {
      findFirst: vi.fn(),
    },
    student: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
    },
    studentAttendance: {
      count: vi.fn(),
    },
    examMark: {
      findMany: vi.fn(),
    },
    feeInvoice: {
      findMany: vi.fn(),
    },
    questionBank: {
      create: vi.fn(),
    },
    aiGenerationLog: {
      create: vi.fn(),
    },
    aiRiskAlert: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
  };

  const mockConfig: any = {
    get: vi.fn().mockReturnValue(null), // simulate test environment without live API key
  };

  beforeEach(() => {
    vi.clearAllMocks();
    geminiService = new GeminiService(mockConfig as ConfigService);
    aiService = new AiService(mockPrisma as any, geminiService);
  });

  describe('generateQuestions', () => {
    it('should generate questions and log the AI generation', async () => {
      mockPrisma.class.findFirst.mockResolvedValue({ id: 'cls-1', name: 'Class 9' });
      mockPrisma.subject.findFirst.mockResolvedValue({ id: 'sub-1', name: 'General Science', code: 'SCI101' });
      mockPrisma.aiGenerationLog.create.mockResolvedValue({ id: 'log-1' });

      const result = await aiService.generateQuestions(schoolId, userId, {
        classId: 'cls-1',
        subjectId: 'sub-1',
        chapter: 'Photosynthesis',
        difficulty: 'MEDIUM',
        questionType: 'MCQ',
        count: 2,
        language: 'BN',
        saveToQuestionBank: false,
      });

      expect(result.success).toBe(true);
      expect(result.logId).toBe('log-1');
      expect(result.totalGenerated).toBeGreaterThan(0);
      expect(mockPrisma.aiGenerationLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            schoolId,
            type: 'QUESTION_PAPER',
            createdById: userId,
          }),
        }),
      );
    });

    it('should optionally save generated questions into question bank', async () => {
      mockPrisma.class.findFirst.mockResolvedValue({ id: 'cls-1', name: 'Class 9' });
      mockPrisma.subject.findFirst.mockResolvedValue({ id: 'sub-1', name: 'General Science', code: 'SCI101' });
      mockPrisma.aiGenerationLog.create.mockResolvedValue({ id: 'log-1' });
      mockPrisma.questionBank.create.mockResolvedValue({ id: 'qb-1' });

      const result = await aiService.generateQuestions(schoolId, userId, {
        classId: 'cls-1',
        subjectId: 'sub-1',
        chapter: 'Photosynthesis',
        difficulty: 'MEDIUM',
        questionType: 'MCQ',
        count: 2,
        language: 'EN',
        saveToQuestionBank: true,
      });

      expect(result.success).toBe(true);
      expect(result.savedToQuestionBankCount).toBeGreaterThan(0);
      expect(mockPrisma.questionBank.create).toHaveBeenCalled();
    });

    it('should throw NotFoundException if class or subject is not found', async () => {
      mockPrisma.class.findFirst.mockResolvedValue(null);
      mockPrisma.subject.findFirst.mockResolvedValue({ id: 'sub-1' });

      await expect(
        aiService.generateQuestions(schoolId, userId, {
          classId: 'invalid-cls',
          subjectId: 'sub-1',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('generateLessonPlan', () => {
    it('should generate a 45-minute lesson plan with phases and teaching aids', async () => {
      mockPrisma.class.findFirst.mockResolvedValue({ id: 'cls-1', name: 'Class 8' });
      mockPrisma.subject.findFirst.mockResolvedValue({ id: 'sub-1', name: 'English' });
      mockPrisma.aiGenerationLog.create.mockResolvedValue({ id: 'log-plan-1' });

      const result = await aiService.generateLessonPlan(schoolId, userId, {
        classId: 'cls-1',
        subjectId: 'sub-1',
        topic: 'Past Tense and Storytelling',
        durationMinutes: 45,
        learningObjectives: ['Differentiate simple past and past continuous'],
        language: 'EN',
      });

      expect(result.success).toBe(true);
      expect(result.lessonPlan).toBeDefined();
      expect(mockPrisma.aiGenerationLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'LESSON_PLAN',
          }),
        }),
      );
    });
  });

  describe('predictAtRiskStudents', () => {
    it('should detect student at risk due to low attendance and poor marks', async () => {
      mockPrisma.student.findMany.mockResolvedValue([
        {
          id: 'student-risk-1',
          firstName: 'Rafiq',
          lastName: 'Islam',
          admissionNo: 'ADM-2026-001',
          enrollments: [],
        },
      ]);

      // Total 20 days, only 10 present (50% attendance -> severe deficit)
      mockPrisma.studentAttendance.count
        .mockResolvedValueOnce(20) // total
        .mockResolvedValueOnce(10); // present

      // Failing marks in 1 subject
      mockPrisma.examMark.findMany.mockResolvedValue([
        { totalMarks: 25, isPassed: false },
        { totalMarks: 40, isPassed: true },
      ]);

      // Outstanding fees
      mockPrisma.feeInvoice.findMany.mockResolvedValue([
        { dueAmount: '4500.00' },
      ]);

      mockPrisma.aiRiskAlert.create.mockImplementation(({ data }: any) => ({
        id: 'alert-1',
        ...data,
      }));

      const result = await aiService.predictAtRiskStudents(schoolId, {
        minAttendanceThreshold: 75,
        minMarksThreshold: 50,
      });

      expect(result.success).toBe(true);
      expect(result.alertsGenerated).toBe(1);
      expect(result.alerts[0].riskLevel).toMatch(/CRITICAL|HIGH/);
      expect(result.alerts[0].riskFactors.length).toBeGreaterThan(0);
      expect(result.alerts[0].recommendedActions.length).toBeGreaterThan(0);
    });
  });

  describe('getRiskAlerts & resolveRiskAlert', () => {
    it('should list unresolved risk alerts ordered by riskScore', async () => {
      mockPrisma.aiRiskAlert.findMany.mockResolvedValue([
        { id: 'alert-1', riskScore: 85, isResolved: false },
      ]);

      const alerts = await aiService.getRiskAlerts(schoolId, false);
      expect(alerts).toHaveLength(1);
      expect(mockPrisma.aiRiskAlert.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { schoolId, isResolved: false },
          orderBy: { riskScore: 'desc' },
        }),
      );
    });

    it('should resolve an existing risk alert with action notes', async () => {
      mockPrisma.aiRiskAlert.findFirst.mockResolvedValue({ id: 'alert-1', schoolId });
      mockPrisma.aiRiskAlert.update.mockResolvedValue({
        id: 'alert-1',
        isResolved: true,
        resolutionNotes: 'Conducted guardian meeting; agreed to after-school remedial sessions.',
      });

      const res = await aiService.resolveRiskAlert(schoolId, 'alert-1', {
        resolutionNotes: 'Conducted guardian meeting; agreed to after-school remedial sessions.',
      });

      expect(res.isResolved).toBe(true);
      expect(mockPrisma.aiRiskAlert.update).toHaveBeenCalled();
    });
  });

  describe('generateRemarks', () => {
    it('should generate personalized report card remarks based on student stats', async () => {
      mockPrisma.student.findFirst.mockResolvedValue({
        id: 'student-1',
        firstName: 'Anika',
        lastName: 'Tabassum',
      });
      mockPrisma.studentAttendance.count
        .mockResolvedValueOnce(50) // total
        .mockResolvedValueOnce(48); // present
      mockPrisma.examMark.findMany.mockResolvedValue([
        { totalMarks: 92, letterGrade: 'A+', subject: { name: 'Bangla' } },
        { totalMarks: 88, letterGrade: 'A+', subject: { name: 'English' } },
      ]);
      mockPrisma.aiGenerationLog.create.mockResolvedValue({ id: 'log-remarks-1' });

      const result = await aiService.generateRemarks(schoolId, userId, {
        studentId: 'student-1',
        tone: 'ENCOURAGING',
        language: 'BN',
      });

      expect(result.success).toBe(true);
      expect(result.remarks).toBeDefined();
      expect(mockPrisma.aiGenerationLog.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'REPORT_REMARKS',
          }),
        }),
      );
    });
  });

  describe('parentBotQuery', () => {
    it('should answer parent inquiries regarding school and student', async () => {
      mockPrisma.student.findFirst.mockResolvedValue({
        id: 'student-1',
        firstName: 'Tahmid',
        lastName: 'Hasan',
        admissionNo: 'ADM-102',
      });

      const result = await aiService.parentBotQuery(schoolId, {
        studentId: 'student-1',
        query: 'What is the upcoming exam routine for next week?',
      });

      expect(result.success).toBe(true);
      expect(result.answer).toBeDefined();
    });
  });
});

