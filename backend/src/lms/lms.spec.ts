import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { LmsService } from './lms.service.js';

describe('Phase 8: LMS, Digital Diary, Homework & CBT Online Exam Unit Tests', () => {
  let prismaMock: any;
  let lmsService: LmsService;

  beforeEach(() => {
    prismaMock = {
      raw: {
        homework: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
        },
        homeworkSubmission: {
          create: vi.fn(),
          update: vi.fn(),
          findFirst: vi.fn(),
          findUnique: vi.fn(),
        },
        questionBank: {
          create: vi.fn(),
          findMany: vi.fn(),
        },
        onlineExam: {
          create: vi.fn(),
          findFirst: vi.fn(),
          findMany: vi.fn(),
        },
        onlineExamAttempt: {
          create: vi.fn(),
          update: vi.fn(),
          findFirst: vi.fn(),
          findUnique: vi.fn(),
        },
        eResource: {
          create: vi.fn(),
          findMany: vi.fn(),
          update: vi.fn(),
        },
      },
    };

    lmsService = new LmsService(prismaMock as any);
  });

  describe('Digital Diary & Homework Lifecycle', () => {
    it('creates a homework assignment with due date and attachments', async () => {
      prismaMock.raw.homework.create.mockResolvedValue({
        id: 'hw-1',
        schoolId: 'school-1',
        title: 'Math Algebra Exercises',
        maxMarks: 10,
      });

      const hw = await lmsService.createHomework('school-1', 'teacher-1', {
        sessionId: 'session-2026',
        classId: 'class-8',
        sectionId: 'sec-1',
        subjectId: 'sub-math',
        title: 'Math Algebra Exercises',
        description: 'Complete exercises 3.1 to 3.5 in notebook',
        assignedDate: '2026-03-01',
        dueDate: '2026-03-05T23:59:59.000Z',
        maxMarks: 10,
      });

      expect(hw.id).toBe('hw-1');
      expect(prismaMock.raw.homework.create).toHaveBeenCalled();
    });

    it('marks submission as LATE if submitted after the due date', async () => {
      const pastDueDate = new Date(Date.now() - 24 * 60 * 60 * 1000); // 1 day ago

      prismaMock.raw.homework.findFirst.mockResolvedValue({
        id: 'hw-1',
        schoolId: 'school-1',
        dueDate: pastDueDate,
      });

      prismaMock.raw.homeworkSubmission.findUnique.mockResolvedValue(null);
      prismaMock.raw.homeworkSubmission.create.mockResolvedValue({
        id: 'sub-1',
        status: 'LATE',
      });

      const submission = await lmsService.submitHomework('school-1', 'stu-1', {
        homeworkId: 'hw-1',
        content: 'Completed answers attached',
      });

      expect(submission.status).toBe('LATE');
      expect(prismaMock.raw.homeworkSubmission.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            status: 'LATE',
          }),
        }),
      );
    });

    it('grades a homework submission and rejects marks exceeding max marks', async () => {
      prismaMock.raw.homeworkSubmission.findFirst.mockResolvedValue({
        id: 'sub-1',
        schoolId: 'school-1',
        homework: { maxMarks: 10 },
      });

      // Marks = 15 > maxMarks 10
      await expect(
        lmsService.gradeHomeworkSubmission('school-1', 'teacher-1', 'sub-1', {
          marksObtained: 15,
        }),
      ).rejects.toThrow(BadRequestException);

      // Marks = 9.5 <= maxMarks 10
      prismaMock.raw.homeworkSubmission.update.mockResolvedValue({
        id: 'sub-1',
        marksObtained: 9.5,
        status: 'GRADED',
      });

      const graded = await lmsService.gradeHomeworkSubmission('school-1', 'teacher-1', 'sub-1', {
        marksObtained: 9.5,
        feedback: 'Excellent handwriting and correct methodology.',
      });

      expect(graded.status).toBe('GRADED');
      expect(graded.marksObtained).toBe(9.5);
    });
  });

  describe('Question Bank & CBT Online Exam Session', () => {
    it('creates a question in the question bank', async () => {
      prismaMock.raw.questionBank.create.mockResolvedValue({
        id: 'qb-1',
        questionText: 'What is the capital of Bangladesh?',
        correctAnswer: ['Dhaka'],
        marks: 1.0,
      });

      const q = await lmsService.createQuestion('school-1', {
        classId: 'class-6',
        subjectId: 'sub-gk',
        type: 'MCQ_SINGLE',
        difficulty: 'EASY',
        questionText: 'What is the capital of Bangladesh?',
        options: [
          { id: 'A', text: 'Chittagong' },
          { id: 'B', text: 'Dhaka' },
          { id: 'C', text: 'Sylhet' },
        ],
        correctAnswer: ['B'],
        marks: 1,
      });

      expect(q.id).toBe('qb-1');
      expect(prismaMock.raw.questionBank.create).toHaveBeenCalled();
    });

    it('starts an online exam and shuffles questions for the student', async () => {
      const now = new Date();
      const exam = {
        id: 'exam-1',
        schoolId: 'school-1',
        title: 'Science Weekly Quiz',
        startTime: new Date(now.getTime() - 10 * 60 * 1000), // Started 10 min ago
        endTime: new Date(now.getTime() + 50 * 60 * 1000), // Ends in 50 min
        durationMinutes: 30,
        isShuffled: true,
        questions: [
          { question: { id: 'q-1', questionText: 'Q1', options: [], marks: 1 } },
          { question: { id: 'q-2', questionText: 'Q2', options: [], marks: 1 } },
          { question: { id: 'q-3', questionText: 'Q3', options: [], marks: 1 } },
        ],
      };

      prismaMock.raw.onlineExam.findFirst.mockResolvedValue(exam);
      prismaMock.raw.onlineExamAttempt.findUnique.mockResolvedValue(null);
      prismaMock.raw.onlineExamAttempt.create.mockResolvedValue({
        id: 'att-1',
        startedAt: now,
      });

      const session = await lmsService.startOnlineExam('school-1', 'stu-1', 'exam-1');

      expect(session.attemptId).toBe('att-1');
      expect(session.questions).toHaveLength(3);
      // Ensure correctAnswer and explanation are omitted from student's payload
      expect(session.questions[0]).not.toHaveProperty('correctAnswer');
      expect(session.questions[0]).not.toHaveProperty('explanation');
    });

    it('rejects starting exam if the exam window has closed', async () => {
      const pastTime = new Date(Date.now() - 2 * 60 * 60 * 1000); // 2 hours ago
      prismaMock.raw.onlineExam.findFirst.mockResolvedValue({
        id: 'exam-1',
        schoolId: 'school-1',
        startTime: new Date(pastTime.getTime() - 60 * 60 * 1000),
        endTime: pastTime,
      });

      await expect(
        lmsService.startOnlineExam('school-1', 'stu-1', 'exam-1'),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Online CBT Exam Auto-Grading & Negative Marking', () => {
    it('auto-grades exam with correct score, deducting negative marks for incorrect answers', async () => {
      const attempt = {
        id: 'att-1',
        studentId: 'stu-1',
        startedAt: new Date(),
        status: 'IN_PROGRESS',
        exam: {
          totalMarks: 3,
          passMarks: 1.5,
          durationMinutes: 30,
          negativeMarkPerWrong: 0.25, // 0.25 penalty per wrong
          questions: [
            {
              question: { id: 'q-1', correctAnswer: ['B'], marks: 1.0 },
            },
            {
              question: { id: 'q-2', correctAnswer: ['A'], marks: 1.0 },
            },
            {
              question: { id: 'q-3', correctAnswer: ['C'], marks: 1.0 },
            },
          ],
        },
      };

      prismaMock.raw.onlineExamAttempt.findFirst.mockResolvedValue(attempt);

      // Student answers:
      // q-1: ['B'] (CORRECT -> +1.0)
      // q-2: ['D'] (WRONG -> -0.25)
      // q-3: [] (UNANSWERED -> 0)
      // Net Score = 1.0 - 0.25 = 0.75. Pass mark = 1.5 -> isPassed = false.
      prismaMock.raw.onlineExamAttempt.update.mockResolvedValue({
        id: 'att-1',
        score: 0.75,
        correctCount: 1,
        wrongCount: 1,
        isPassed: false,
        submittedAt: new Date(),
      });

      const result = await lmsService.submitOnlineExam('school-1', 'stu-1', {
        attemptId: 'att-1',
        answers: {
          'q-1': ['B'],
          'q-2': ['D'],
        },
      });

      expect(result.score).toBe(0.75);
      expect(result.correctCount).toBe(1);
      expect(result.wrongCount).toBe(1);
      expect(result.isPassed).toBe(false);
      expect(prismaMock.raw.onlineExamAttempt.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            score: 0.75,
            correctCount: 1,
            wrongCount: 1,
            isPassed: false,
            status: 'COMPLETED',
          }),
        }),
      );
    });
  });

  describe('E-Resource Library Management', () => {
    it('creates an e-resource and increments download count', async () => {
      prismaMock.raw.eResource.create.mockResolvedValue({
        id: 'res-1',
        schoolId: 'school-1',
        title: 'Physics Chapter 4 Lecture Notes',
        type: 'PDF',
      });

      const res = await lmsService.createEResource('school-1', {
        classId: 'class-9',
        subjectId: 'sub-physics',
        title: 'Physics Chapter 4 Lecture Notes',
        type: 'PDF',
        fileUrl: 'https://cdn.example.com/physics-ch4.pdf',
      });

      expect(res.id).toBe('res-1');

      prismaMock.raw.eResource.update.mockResolvedValue({
        id: 'res-1',
        downloadCount: 1,
      });

      const updated = await lmsService.incrementDownload('school-1', 'res-1');
      expect(updated.downloadCount).toBe(1);
    });
  });
});
