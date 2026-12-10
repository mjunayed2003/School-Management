import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { OnlineExamStatus, type Prisma, type QuestionType } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateOnlineExamDto,
  UpdateOnlineExamDto,
  AddExamQuestionsDto,
  AddQuestionRuleDto,
  OnlineExamQueryDto,
} from '../dto/exam.dto.js';
import type { StudentExamQuestionView, QuestionOptionItem } from '../online-exams.types.js';
import { seededShuffle } from '../utils/prng-shuffle.util.js';

@Injectable()
export class ExamSetupService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Creates a new online exam definition.
   */
  async createExam(tenantId: string, dto: CreateOnlineExamDto, principal: AuthenticatedPrincipal) {
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);

    if (endTime <= startTime) {
      throw new BadRequestException('Exam end time must be strictly after start time');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify subject & level exist in tenant
      const subject = await tx.subject.findFirst({
        where: { tenantId, id: dto.subjectId },
      });
      if (!subject) {
        throw new NotFoundException('Subject not found');
      }

      const level = await tx.level.findFirst({
        where: { tenantId, id: dto.levelId },
      });
      if (!level) {
        throw new NotFoundException('Academic level not found');
      }

      if (dto.sectionId) {
        const section = await tx.section.findFirst({
          where: { tenantId, id: dto.sectionId },
        });
        if (!section) {
          throw new NotFoundException('Section not found');
        }
      }

      // 2. Create the online exam in DRAFT status
      const exam = await tx.onlineExam.create({
        data: {
          tenantId,
          examScheduleId: dto.examScheduleId ?? null,
          subjectId: dto.subjectId,
          levelId: dto.levelId,
          sectionId: dto.sectionId ?? null,
          title: dto.title.trim(),
          description: dto.description?.trim() ?? null,
          totalMarks: dto.totalMarks,
          passMarks: dto.passMarks,
          negativeMarkingRate: dto.negativeMarkingRate,
          durationMinutes: dto.durationMinutes,
          startTime,
          endTime,
          attemptsAllowed: dto.attemptsAllowed,
          showResultsPolicy: dto.showResultsPolicy,
          concurrencySetting: dto.concurrencySetting,
          status: OnlineExamStatus.DRAFT,
          createdById: principal.userId,
        },
      });

      // 3. Attach initial questions if provided
      if (dto.questionIds && dto.questionIds.length > 0) {
        const questions = await tx.questionBankItem.findMany({
          where: {
            tenantId,
            id: { in: dto.questionIds },
            isActive: true,
          },
        });

        if (questions.length !== dto.questionIds.length) {
          throw new BadRequestException('One or more selected questions are invalid or inactive');
        }

        const examQuestionsData = questions.map((q, idx) => ({
          tenantId,
          examId: exam.id,
          questionId: q.id,
          points: q.defaultPoints,
          orderIndex: idx,
        }));

        await tx.onlineExamQuestion.createMany({
          data: examQuestionsData,
        });
      }

      // 4. Record audit event
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_CREATED',
        entityType: 'OnlineExam',
        entityId: exam.id,
      });

      return exam;
    });
  }

  /**
   * Updates an existing exam definition.
   */
  async updateExam(
    tenantId: string,
    examId: string,
    dto: UpdateOnlineExamDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      if (exam.status === OnlineExamStatus.CLOSED && dto.status !== OnlineExamStatus.ARCHIVED) {
        throw new BadRequestException('Closed exams cannot be modified');
      }

      const updateData: Record<string, unknown> = {};
      if (dto.title !== undefined) updateData.title = dto.title.trim();
      if (dto.description !== undefined) updateData.description = dto.description?.trim() ?? null;
      if (dto.totalMarks !== undefined) updateData.totalMarks = dto.totalMarks;
      if (dto.passMarks !== undefined) updateData.passMarks = dto.passMarks;
      if (dto.negativeMarkingRate !== undefined)
        updateData.negativeMarkingRate = dto.negativeMarkingRate;
      if (dto.durationMinutes !== undefined) updateData.durationMinutes = dto.durationMinutes;
      if (dto.attemptsAllowed !== undefined) updateData.attemptsAllowed = dto.attemptsAllowed;
      if (dto.showResultsPolicy !== undefined) updateData.showResultsPolicy = dto.showResultsPolicy;
      if (dto.concurrencySetting !== undefined)
        updateData.concurrencySetting = dto.concurrencySetting;
      if (dto.status !== undefined) updateData.status = dto.status;

      if (dto.startTime || dto.endTime) {
        const startTime = dto.startTime ? new Date(dto.startTime) : exam.startTime;
        const endTime = dto.endTime ? new Date(dto.endTime) : exam.endTime;
        if (endTime <= startTime) {
          throw new BadRequestException('Exam end time must be strictly after start time');
        }
        updateData.startTime = startTime;
        updateData.endTime = endTime;
      }

      const updated = await tx.onlineExam.update({
        where: { tenantId_id: { tenantId, id: examId } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_UPDATED',
        entityType: 'OnlineExam',
        entityId: examId,
      });

      return updated;
    });
  }

  /**
   * Adds fixed questions to an online exam.
   */
  async addQuestions(
    tenantId: string,
    examId: string,
    dto: AddExamQuestionsDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }
      if (exam.status !== OnlineExamStatus.DRAFT) {
        throw new BadRequestException('Questions can only be added to DRAFT exams');
      }

      const questionIds = dto.questions.map((q) => q.questionId);
      const questions = await tx.questionBankItem.findMany({
        where: {
          tenantId,
          id: { in: questionIds },
          isActive: true,
        },
      });

      if (questions.length !== questionIds.length) {
        throw new BadRequestException('One or more questions are invalid or inactive');
      }

      const created = [];
      for (const item of dto.questions) {
        const questionEntry = await tx.onlineExamQuestion.upsert({
          where: {
            tenantId_examId_questionId: {
              tenantId,
              examId,
              questionId: item.questionId,
            },
          },
          update: {
            points: item.points,
            orderIndex: item.orderIndex,
          },
          create: {
            tenantId,
            examId,
            questionId: item.questionId,
            points: item.points,
            orderIndex: item.orderIndex,
          },
        });
        created.push(questionEntry);
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_QUESTIONS_ADDED',
        entityType: 'OnlineExam',
        entityId: examId,
      });

      return created;
    });
  }

  /**
   * Adds a dynamic question picking rule (e.g. 10 MEDIUM questions with tag 'algebra').
   */
  async addQuestionRule(
    tenantId: string,
    examId: string,
    dto: AddQuestionRuleDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }
      if (exam.status !== OnlineExamStatus.DRAFT) {
        throw new BadRequestException('Rules can only be added to DRAFT exams');
      }

      const rule = await tx.onlineExamQuestionRule.create({
        data: {
          tenantId,
          examId,
          tag: dto.tag?.trim() ?? null,
          difficulty: dto.difficulty ?? null,
          questionCount: dto.questionCount,
          pointsPerQuestion: dto.pointsPerQuestion,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_RULE_ADDED',
        entityType: 'OnlineExamQuestionRule',
        entityId: rule.id,
      });

      return rule;
    });
  }

  /**
   * Deletes a dynamic question picking rule from a DRAFT online exam.
   */
  async deleteQuestionRule(
    tenantId: string,
    examId: string,
    ruleId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }
      if (exam.status !== OnlineExamStatus.DRAFT) {
        throw new BadRequestException('Rules can only be removed from DRAFT exams');
      }

      const rule = await tx.onlineExamQuestionRule.findFirst({
        where: { tenantId, id: ruleId, examId },
      });
      if (!rule) {
        throw new NotFoundException('Question rule not found');
      }

      await tx.onlineExamQuestionRule.delete({
        where: { tenantId_id: { tenantId, id: ruleId } },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_RULE_DELETED',
        entityType: 'OnlineExamQuestionRule',
        entityId: ruleId,
      });

      return { success: true, id: ruleId };
    });
  }

  /**
   * Publishes an online exam so students can begin taking it during the scheduled window.
   */
  async publishExam(tenantId: string, examId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
        include: {
          examQuestions: true,
          rules: true,
        },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      if (exam.examQuestions.length === 0 && exam.rules.length === 0) {
        throw new BadRequestException('Cannot publish an exam with no questions or question rules');
      }

      const published = await tx.onlineExam.update({
        where: { tenantId_id: { tenantId, id: examId } },
        data: { status: OnlineExamStatus.PUBLISHED },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_PUBLISHED',
        entityType: 'OnlineExam',
        entityId: examId,
      });

      return published;
    });
  }

  /**
   * Closes an online exam manually or after the scheduled window ends.
   */
  async closeExam(tenantId: string, examId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
      });
      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      const closed = await tx.onlineExam.update({
        where: { tenantId_id: { tenantId, id: examId } },
        data: { status: OnlineExamStatus.CLOSED },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'ONLINE_EXAM_CLOSED',
        entityType: 'OnlineExam',
        entityId: examId,
      });

      return closed;
    });
  }

  /**
   * Resolves questions deterministically for a student attempt.
   * Shuffles questions and options per student's attempt random seed.
   * STRICT SECURITY GUARANTEE: Never includes answer key data in output.
   */
  async resolveQuestionsForAttempt(
    tx: TenantTx,
    tenantId: string,
    examId: string,
    randomSeed: bigint,
  ): Promise<StudentExamQuestionView[]> {
    // 1. Fetch fixed questions
    const fixedQuestions = await tx.onlineExamQuestion.findMany({
      where: { tenantId, examId },
      include: {
        question: true,
      },
      orderBy: { orderIndex: 'asc' },
    });

    const candidateQuestions: Array<{
      id: string;
      questionText: string;
      type: QuestionType;
      imageStorageKey: string | null;
      options: QuestionOptionItem[];
      points: number;
    }> = [];

    const includedQuestionIds = new Set<string>();

    for (const fq of fixedQuestions) {
      if (fq.question.isActive && !includedQuestionIds.has(fq.question.id)) {
        includedQuestionIds.add(fq.question.id);
        const rawOptions = (fq.question.optionsJson as unknown as QuestionOptionItem[]) || [];
        candidateQuestions.push({
          id: fq.question.id,
          questionText: fq.question.questionText,
          type: fq.question.type,
          imageStorageKey: fq.question.imageStorageKey,
          options: rawOptions,
          points: Number(fq.points),
        });
      }
    }

    // 2. Resolve rules if any
    const rules = await tx.onlineExamQuestionRule.findMany({
      where: { tenantId, examId },
    });

    for (const rule of rules) {
      const whereClause: Record<string, unknown> = {
        tenantId,
        isActive: true,
      };
      if (rule.tag) {
        whereClause.tags = { has: rule.tag };
      }
      if (rule.difficulty) {
        whereClause.difficulty = rule.difficulty;
      }
      if (includedQuestionIds.size > 0) {
        whereClause.id = { notIn: Array.from(includedQuestionIds) };
      }

      const matchedQuestions = await tx.questionBankItem.findMany({
        where: whereClause,
      });

      // Deterministically pick rule.questionCount questions using rule-derived sub-seed
      const shuffledMatched = seededShuffle(
        matchedQuestions,
        randomSeed + BigInt(rule.id.charCodeAt(0) || 1),
      );
      const picked = shuffledMatched.slice(0, rule.questionCount);

      for (const q of picked) {
        includedQuestionIds.add(q.id);
        const rawOptions = (q.optionsJson as unknown as QuestionOptionItem[]) || [];
        candidateQuestions.push({
          id: q.id,
          questionText: q.questionText,
          type: q.type,
          imageStorageKey: q.imageStorageKey,
          options: rawOptions,
          points: Number(rule.pointsPerQuestion),
        });
      }
    }

    // 3. Shuffle question order deterministically using attempt randomSeed
    const shuffledQuestions = seededShuffle(candidateQuestions, randomSeed);

    // 4. Shuffle options order for each question deterministically
    return shuffledQuestions.map((q, idx) => {
      // Sub-seed combining attempt seed and question index
      const optionSeed = randomSeed + BigInt(idx + 1) * BigInt(7919);
      const shuffledOptions = seededShuffle(q.options, optionSeed);

      // Sanitize options to guarantee NO answer key or restricted flags exist
      const sanitizedOptions: QuestionOptionItem[] = shuffledOptions.map((opt) => ({
        id: opt.id,
        text: opt.text,
        imageStorageKey: opt.imageStorageKey ?? null,
      }));

      return {
        questionId: q.id,
        orderIndex: idx,
        type: q.type,
        questionText: q.questionText,
        imageStorageKey: q.imageStorageKey,
        options: sanitizedOptions,
        points: q.points,
      };
    });
  }

  /**
   * Retrieves exam details for teachers/admins.
   */
  async getExamDetails(tenantId: string, examId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const exam = await tx.onlineExam.findFirst({
        where: { tenantId, id: examId, deletedAt: null },
        include: {
          examQuestions: {
            include: {
              question: {
                select: {
                  id: true,
                  questionText: true,
                  type: true,
                  difficulty: true,
                  language: true,
                  tags: true,
                  defaultPoints: true,
                  version: true,
                },
              },
            },
            orderBy: { orderIndex: 'asc' },
          },
          rules: true,
          _count: {
            select: { attempts: true },
          },
        },
      });

      if (!exam) {
        throw new NotFoundException('Online exam not found');
      }

      return exam;
    });
  }

  /**
   * Lists exams for teacher/admin dashboard with pagination.
   */
  async listExams(tenantId: string, query: OnlineExamQueryDto) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.OnlineExamWhereInput = {
        tenantId,
        deletedAt: null,
      };

      if (query.subjectId) where.subjectId = query.subjectId;
      if (query.levelId) where.levelId = query.levelId;
      if (query.sectionId) where.sectionId = query.sectionId;
      if (query.status) where.status = query.status;

      const skip = (query.page - 1) * query.limit;

      const [items, total] = await Promise.all([
        tx.onlineExam.findMany({
          where,
          skip,
          take: query.limit,
          orderBy: { createdAt: 'desc' },
          include: {
            subject: {
              select: { id: true, code: true, name: true, nameEn: true, nameBn: true },
            },
            level: {
              select: { id: true, name: true, nameBn: true },
            },
            section: {
              select: { id: true, name: true },
            },
            rules: {
              orderBy: { createdAt: 'asc' },
            },
            _count: {
              select: {
                examQuestions: true,
                rules: true,
                attempts: true,
              },
            },
          },
        }),
        tx.onlineExam.count({ where }),
      ]);

      return {
        items,
        meta: {
          total,
          page: query.page,
          limit: query.limit,
          totalPages: Math.ceil(total / query.limit),
        },
      };
    });
  }

  /**
   * Lists active and upcoming exams for a student based on enrollment.
   */
  async listAvailableExamsForStudent(
    tenantId: string,
    studentLevelId: string,
    studentSectionId?: string | null,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const now = new Date();

      const exams = await tx.onlineExam.findMany({
        where: {
          tenantId,
          levelId: studentLevelId,
          deletedAt: null,
          status: OnlineExamStatus.PUBLISHED,
          endTime: { gte: now },
          OR: [{ sectionId: null }, ...(studentSectionId ? [{ sectionId: studentSectionId }] : [])],
        },
        select: {
          id: true,
          title: true,
          description: true,
          subjectId: true,
          durationMinutes: true,
          startTime: true,
          endTime: true,
          totalMarks: true,
          passMarks: true,
          negativeMarkingRate: true,
          attemptsAllowed: true,
          showResultsPolicy: true,
        },
        orderBy: { startTime: 'asc' },
      });

      return exams;
    });
  }
}
