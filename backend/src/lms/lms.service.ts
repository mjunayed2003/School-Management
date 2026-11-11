import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type {
  CreateHomeworkDto,
  SubmitHomeworkDto,
  GradeHomeworkSubmissionDto,
  CreateQuestionDto,
  CreateOnlineExamDto,
  SubmitOnlineExamDto,
  CreateEResourceDto,
} from './schemas/lms.schema.js';

@Injectable()
export class LmsService {
  constructor(private readonly prisma: PrismaService) {}

  private normalizeDate(dateStr: string): Date {
    const d = new Date(dateStr);
    return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  }

  // ==========================================
  // 1. Digital Diary & Homework
  // ==========================================
  async createHomework(schoolId: string, teacherId: string, dto: CreateHomeworkDto) {
    return this.prisma.raw.homework.create({
      data: {
        schoolId,
        sessionId: dto.sessionId,
        classId: dto.classId,
        sectionId: dto.sectionId,
        subjectId: dto.subjectId,
        teacherId,
        title: dto.title,
        description: dto.description,
        assignedDate: this.normalizeDate(dto.assignedDate),
        dueDate: new Date(dto.dueDate),
        maxMarks: dto.maxMarks,
        attachments: dto.attachments ?? [],
      },
    });
  }

  async listHomework(
    schoolId: string,
    query: { classId?: string; sectionId?: string; subjectId?: string },
  ) {
    const where: any = { schoolId };
    if (query.classId) where.classId = query.classId;
    if (query.sectionId) where.sectionId = query.sectionId;
    if (query.subjectId) where.subjectId = query.subjectId;

    return this.prisma.raw.homework.findMany({
      where,
      orderBy: { dueDate: 'desc' },
      include: {
        class: { select: { name: true } },
        section: { select: { name: true } },
        subject: { select: { name: true } },
        teacher: { select: { firstName: true, lastName: true } },
        _count: { select: { submissions: true } },
      },
    });
  }

  async getHomeworkDetails(schoolId: string, homeworkId: string) {
    const homework = await this.prisma.raw.homework.findFirst({
      where: { id: homeworkId, schoolId },
      include: {
        class: true,
        section: true,
        subject: true,
        teacher: { select: { firstName: true, lastName: true } },
        submissions: {
          include: {
            student: { select: { id: true, firstName: true, lastName: true, studentId: true } },
          },
        },
      },
    });

    if (!homework) throw new NotFoundException('Homework assignment not found');
    return homework;
  }

  async submitHomework(schoolId: string, studentId: string, dto: SubmitHomeworkDto) {
    const homework = await this.prisma.raw.homework.findFirst({
      where: { id: dto.homeworkId, schoolId },
    });
    if (!homework) throw new NotFoundException('Homework not found');

    const now = new Date();
    const isLate = now > homework.dueDate;

    const existing = await this.prisma.raw.homeworkSubmission.findUnique({
      where: {
        homeworkId_studentId: {
          homeworkId: dto.homeworkId,
          studentId,
        },
      },
    });

    if (existing) {
      return this.prisma.raw.homeworkSubmission.update({
        where: { id: existing.id },
        data: {
          content: dto.content,
          attachments: dto.attachments ?? [],
          submittedAt: now,
          status: isLate ? 'LATE' : 'SUBMITTED',
        },
      });
    }

    return this.prisma.raw.homeworkSubmission.create({
      data: {
        schoolId,
        homeworkId: dto.homeworkId,
        studentId,
        content: dto.content,
        attachments: dto.attachments ?? [],
        submittedAt: now,
        status: isLate ? 'LATE' : 'SUBMITTED',
      },
    });
  }

  async gradeHomeworkSubmission(
    schoolId: string,
    evaluatorId: string,
    submissionId: string,
    dto: GradeHomeworkSubmissionDto,
  ) {
    const submission = await this.prisma.raw.homeworkSubmission.findFirst({
      where: { id: submissionId, schoolId },
      include: { homework: true },
    });
    if (!submission) throw new NotFoundException('Submission not found');

    if (dto.marksObtained > (submission.homework.maxMarks ?? 10)) {
      throw new BadRequestException(
        `Marks obtained (${dto.marksObtained}) cannot exceed max marks (${submission.homework.maxMarks})`,
      );
    }

    return this.prisma.raw.homeworkSubmission.update({
      where: { id: submissionId },
      data: {
        marksObtained: dto.marksObtained,
        feedback: dto.feedback,
        status: 'GRADED',
        evaluatedById: evaluatorId,
        evaluatedAt: new Date(),
      },
    });
  }

  // ==========================================
  // 2. Question Bank
  // ==========================================
  async createQuestion(schoolId: string, dto: CreateQuestionDto) {
    return this.prisma.raw.questionBank.create({
      data: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        chapter: dto.chapter,
        type: dto.type,
        difficulty: dto.difficulty,
        questionText: dto.questionText,
        options: dto.options,
        correctAnswer: dto.correctAnswer,
        explanation: dto.explanation,
        marks: dto.marks,
      },
    });
  }

  async listQuestions(schoolId: string, classId?: string, subjectId?: string) {
    const where: any = { schoolId };
    if (classId) where.classId = classId;
    if (subjectId) where.subjectId = subjectId;

    return this.prisma.raw.questionBank.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        class: { select: { name: true } },
        subject: { select: { name: true } },
      },
    });
  }

  // ==========================================
  // 3. Online CBT Exam & Auto-Grading Engine
  // ==========================================
  async createOnlineExam(schoolId: string, dto: CreateOnlineExamDto) {
    return this.prisma.raw.onlineExam.create({
      data: {
        schoolId,
        sessionId: dto.sessionId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        title: dto.title,
        instructions: dto.instructions,
        durationMinutes: dto.durationMinutes,
        totalMarks: dto.totalMarks,
        passMarks: dto.passMarks,
        negativeMarkPerWrong: dto.negativeMarkPerWrong,
        isShuffled: dto.isShuffled,
        startTime: new Date(dto.startTime),
        endTime: new Date(dto.endTime),
        isPublished: true,
        questions: {
          create: dto.questionIds.map((qid, idx) => ({
            questionId: qid,
            order: idx + 1,
          })),
        },
      },
      include: {
        questions: true,
      },
    });
  }

  async startOnlineExam(schoolId: string, studentId: string, examId: string) {
    const exam = await this.prisma.raw.onlineExam.findFirst({
      where: { id: examId, schoolId },
      include: {
        questions: {
          include: {
            question: true,
          },
        },
      },
    });

    if (!exam) throw new NotFoundException('Online exam not found');

    const now = new Date();
    if (now < exam.startTime || now > exam.endTime) {
      throw new BadRequestException('Exam window is not currently open');
    }

    const existingAttempt = await this.prisma.raw.onlineExamAttempt.findUnique({
      where: {
        examId_studentId: {
          examId,
          studentId,
        },
      },
    });

    if (existingAttempt) {
      if (existingAttempt.status === 'COMPLETED' || existingAttempt.status === 'EXPIRED') {
        throw new ConflictException('You have already completed this exam');
      }
      // Resume existing in-progress attempt
      return this.formatExamSession(exam, existingAttempt);
    }

    // Start fresh attempt
    const attempt = await this.prisma.raw.onlineExamAttempt.create({
      data: {
        schoolId,
        examId,
        studentId,
        startedAt: now,
        status: 'IN_PROGRESS',
        totalQuestions: exam.questions.length,
      },
    });

    return this.formatExamSession(exam, attempt);
  }

  private formatExamSession(exam: any, attempt: any) {
    let questionList = exam.questions.map((q: any) => ({
      id: q.question.id,
      questionText: q.question.questionText,
      type: q.question.type,
      options: q.question.options,
      marks: q.question.marks,
    }));

    if (exam.isShuffled) {
      // Fisher-Yates shuffle
      questionList = questionList.sort(() => Math.random() - 0.5);
    }

    return {
      attemptId: attempt.id,
      examId: exam.id,
      title: exam.title,
      instructions: exam.instructions,
      durationMinutes: exam.durationMinutes,
      startedAt: attempt.startedAt,
      questions: questionList,
    };
  }

  async submitOnlineExam(
    schoolId: string,
    studentId: string,
    dto: SubmitOnlineExamDto,
  ) {
    const attempt = await this.prisma.raw.onlineExamAttempt.findFirst({
      where: { id: dto.attemptId, studentId, schoolId },
      include: {
        exam: {
          include: {
            questions: { include: { question: true } },
          },
        },
      },
    });

    if (!attempt) throw new NotFoundException('Exam attempt not found');

    if (attempt.status === 'COMPLETED') {
      throw new ConflictException('Exam is already submitted');
    }

    const exam = attempt.exam;
    const now = new Date();

    // Check timer expiration: startedAt + durationMinutes + 1 min grace
    const expiryTime = new Date(attempt.startedAt.getTime() + (exam.durationMinutes + 1) * 60 * 1000);
    const isExpired = now > expiryTime;

    // Auto-Grading Engine
    let totalScore = 0;
    let correctCount = 0;
    let wrongCount = 0;

    for (const eq of exam.questions) {
      const q = eq.question;
      const studentAnswers = dto.answers[q.id] || [];
      const correctAnswers: string[] = q.correctAnswer as string[];

      if (studentAnswers.length > 0) {
        // Compare answers
        const isExactMatch =
          studentAnswers.length === correctAnswers.length &&
          studentAnswers.every((ans) => correctAnswers.includes(ans));

        if (isExactMatch) {
          correctCount++;
          totalScore += q.marks;
        } else {
          wrongCount++;
          totalScore -= exam.negativeMarkPerWrong;
        }
      }
    }

    const finalScore = Math.max(0, Number(totalScore.toFixed(2)));
    const isPassed = finalScore >= exam.passMarks;
    const finalStatus = isExpired ? 'EXPIRED' : 'COMPLETED';

    const updated = await this.prisma.raw.onlineExamAttempt.update({
      where: { id: attempt.id },
      data: {
        submittedAt: now,
        score: finalScore,
        correctCount,
        wrongCount,
        isPassed,
        status: finalStatus,
        answers: dto.answers,
      },
    });

    return {
      success: true,
      status: finalStatus,
      score: updated.score,
      totalMarks: exam.totalMarks,
      passMarks: exam.passMarks,
      isPassed: updated.isPassed,
      correctCount: updated.correctCount,
      wrongCount: updated.wrongCount,
      submittedAt: updated.submittedAt,
    };
  }

  // ==========================================
  // 4. E-Resource Library
  // ==========================================
  async createEResource(schoolId: string, dto: CreateEResourceDto) {
    return this.prisma.raw.eResource.create({
      data: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        title: dto.title,
        type: dto.type,
        fileUrl: dto.fileUrl,
        videoEmbedUrl: dto.videoEmbedUrl,
        description: dto.description,
      },
    });
  }

  async listEResources(schoolId: string, classId?: string, subjectId?: string) {
    const where: any = { schoolId };
    if (classId) where.classId = classId;
    if (subjectId) where.subjectId = subjectId;

    return this.prisma.raw.eResource.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        class: { select: { name: true } },
        subject: { select: { name: true } },
      },
    });
  }

  async incrementDownload(schoolId: string, resourceId: string) {
    return this.prisma.raw.eResource.update({
      where: { id: resourceId },
      data: { downloadCount: { increment: 1 } },
    });
  }
}

