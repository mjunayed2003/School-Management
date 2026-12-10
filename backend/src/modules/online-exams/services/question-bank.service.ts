import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateQuestionBankItemDto,
  UpdateQuestionBankItemDto,
  QuestionBankQueryDto,
} from '../dto/question.dto.js';
import { sanitizeOnlineExamHtml } from '../utils/html-sanitizer.util.js';

@Injectable()
export class QuestionBankService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Creates a new question in the question bank.
   * Restricts answer key storage to a separate table (question_answer_keys).
   */
  async createQuestion(
    tenantId: string,
    dto: CreateQuestionBankItemDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 0. Verify subject and level exist in tenant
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

      // 1. Sanitize text
      const cleanQuestionText = sanitizeOnlineExamHtml(dto.questionText);
      const cleanOptions = dto.options?.map((opt) => ({
        id: opt.id,
        text: sanitizeOnlineExamHtml(opt.text),
        imageStorageKey: opt.imageStorageKey ?? null,
      }));

      // 2. Validate options based on question type
      if (['MCQ', 'MULTI_SELECT', 'TRUE_FALSE'].includes(dto.type)) {
        if (!cleanOptions || cleanOptions.length < 2) {
          throw new BadRequestException('Objective questions must contain at least 2 options');
        }
        if (dto.answerKey.correctOptionIds.length === 0) {
          throw new BadRequestException(
            'Objective questions must have at least one correct option',
          );
        }
        if (dto.type === 'TRUE_FALSE' && cleanOptions.length !== 2) {
          throw new BadRequestException('True/False questions must contain exactly 2 options');
        }
      }

      // 3. Create question item without answer key
      const question = await tx.questionBankItem.create({
        data: {
          tenantId,
          subjectId: dto.subjectId,
          levelId: dto.levelId,
          type: dto.type,
          difficulty: dto.difficulty,
          language: dto.language,
          tags: dto.tags,
          questionText: cleanQuestionText,
          imageStorageKey: dto.imageStorageKey ?? null,
          optionsJson: cleanOptions
            ? (cleanOptions as unknown as Prisma.InputJsonValue)
            : undefined,
          defaultPoints: dto.defaultPoints,
          version: 1,
          isActive: true,
          authorId: principal.userId,
        },
      });

      // 4. Store answer key separately in restricted table
      await tx.questionAnswerKey.create({
        data: {
          tenantId,
          questionId: question.id,
          correctOptionIds: dto.answerKey.correctOptionIds,
          sampleAnswer: dto.answerKey.sampleAnswer
            ? sanitizeOnlineExamHtml(dto.answerKey.sampleAnswer)
            : null,
          explanation: dto.answerKey.explanation
            ? sanitizeOnlineExamHtml(dto.answerKey.explanation)
            : null,
          rubric: dto.answerKey.rubric
            ? (dto.answerKey.rubric as unknown as Prisma.InputJsonValue)
            : undefined,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'QUESTION_BANK_ITEM_CREATED',
        entityType: 'QuestionBankItem',
        entityId: question.id,
      });

      return question;
    });
  }

  /**
   * Updates an existing question. Increments version number.
   */
  async updateQuestion(
    tenantId: string,
    questionId: string,
    dto: UpdateQuestionBankItemDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.questionBankItem.findFirst({
        where: { tenantId, id: questionId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Question not found');
      }

      const cleanQuestionText = dto.questionText
        ? sanitizeOnlineExamHtml(dto.questionText)
        : undefined;

      const cleanOptions = dto.options
        ? dto.options.map((opt) => ({
            id: opt.id,
            text: sanitizeOnlineExamHtml(opt.text),
            imageStorageKey: opt.imageStorageKey ?? null,
          }))
        : undefined;

      const updated = await tx.questionBankItem.update({
        where: { tenantId_id: { tenantId, id: questionId } },
        data: {
          type: dto.type ?? undefined,
          difficulty: dto.difficulty ?? undefined,
          language: dto.language ?? undefined,
          tags: dto.tags ?? undefined,
          questionText: cleanQuestionText,
          imageStorageKey: dto.imageStorageKey ?? undefined,
          optionsJson: cleanOptions
            ? (cleanOptions as unknown as Prisma.InputJsonValue)
            : undefined,
          defaultPoints: dto.defaultPoints ?? undefined,
          isActive: dto.isActive ?? undefined,
          version: existing.version + 1,
        },
      });

      if (dto.answerKey) {
        await tx.questionAnswerKey.upsert({
          where: { tenantId_questionId: { tenantId, questionId } },
          update: {
            correctOptionIds: dto.answerKey.correctOptionIds ?? undefined,
            sampleAnswer: dto.answerKey.sampleAnswer
              ? sanitizeOnlineExamHtml(dto.answerKey.sampleAnswer)
              : undefined,
            explanation: dto.answerKey.explanation
              ? sanitizeOnlineExamHtml(dto.answerKey.explanation)
              : undefined,
            rubric: dto.answerKey.rubric
              ? (dto.answerKey.rubric as unknown as Prisma.InputJsonValue)
              : undefined,
          },
          create: {
            tenantId,
            questionId,
            correctOptionIds: dto.answerKey.correctOptionIds ?? [],
            sampleAnswer: dto.answerKey.sampleAnswer
              ? sanitizeOnlineExamHtml(dto.answerKey.sampleAnswer)
              : null,
            explanation: dto.answerKey.explanation
              ? sanitizeOnlineExamHtml(dto.answerKey.explanation)
              : null,
            rubric: dto.answerKey.rubric
              ? (dto.answerKey.rubric as unknown as Prisma.InputJsonValue)
              : undefined,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'QUESTION_BANK_ITEM_UPDATED',
        entityType: 'QuestionBankItem',
        entityId: questionId,
      });

      return updated;
    });
  }

  /**
   * Retrieves a single question by id.
   */
  async getQuestionById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const question = await tx.questionBankItem.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: { answerKey: true },
      });
      if (!question) {
        throw new NotFoundException('Question not found');
      }
      return question;
    });
  }

  /**
   * Soft-deletes a question by marking it inactive.
   */
  async deleteQuestion(tenantId: string, id: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const question = await tx.questionBankItem.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!question) {
        throw new NotFoundException('Question not found');
      }
      await tx.questionBankItem.update({
        where: { tenantId_id: { tenantId, id } },
        data: { isActive: false, deletedAt: new Date() },
      });
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'QUESTION_DELETED',
        entityType: 'QuestionBankItem',
        entityId: id,
      });
      return { success: true };
    });
  }

  /**
   * Retrieves questions with pagination and filters.
   * If caller is a student, answerKey is strictly omitted.
   */
  async listQuestions(
    tenantId: string,
    query: QuestionBankQueryDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const skip = (query.page - 1) * query.limit;
      const where: Record<string, unknown> = {
        tenantId,
        deletedAt: null,
      };

      if (query.subjectId) where.subjectId = query.subjectId;
      if (query.levelId) where.levelId = query.levelId;
      if (query.type) where.type = query.type;
      if (query.difficulty) where.difficulty = query.difficulty;
      if (query.tag) where.tags = { has: query.tag };

      const isTeacherOrAdmin = [
        'ADMIN',
        'SUPER_ADMIN',
        'OWNER',
        'PRINCIPAL',
        'HEADMASTER',
        'TEACHER',
      ].includes(principal.role);

      if (!isTeacherOrAdmin) {
        // Students should never list the raw question bank directly
        throw new ForbiddenException('Access denied to Question Bank');
      }

      const [items, total] = await Promise.all([
        tx.questionBankItem.findMany({
          where,
          include: {
            answerKey: true,
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: query.limit,
        }),
        tx.questionBankItem.count({ where }),
      ]);

      return {
        data: items,
        meta: {
          total,
          page: query.page,
          limit: query.limit,
          totalPages: Math.ceil(total / query.limit),
        },
      };
    });
  }
}
