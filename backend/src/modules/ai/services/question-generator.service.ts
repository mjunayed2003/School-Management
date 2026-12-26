import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  AiDraftStatus,
  AiDraftType,
  QuestionDifficulty,
  QuestionLanguage,
  QuestionType,
  type Prisma,
} from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AiGatewayService } from './ai-gateway.service.js';
import { PromptBuilderService } from './prompt-builder.service.js';
import {
  type GenerateQuestionsRequestDto,
  aiGeneratedQuestionsResponseSchema,
  type AiGeneratedQuestionsResponseDto,
} from '../dto/generate-questions.dto.js';
import { sanitizeOnlineExamHtml } from '../../online-exams/utils/html-sanitizer.util.js';

@Injectable()
export class QuestionGeneratorService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AiGatewayService)
    private readonly aiGateway: AiGatewayService,
    @Inject(PromptBuilderService)
    private readonly promptBuilder: PromptBuilderService,
  ) {}

  /**
   * Generates curriculum question drafts using AI.
   * STRICT SAFETY GUARANTEE: The generated items are strictly DRAFTS stored in ai_drafts.
   * They NEVER enter the Question Bank until human teacher review and explicit approval.
   */
  async generateQuestions(
    tenantId: string,
    dto: GenerateQuestionsRequestDto,
    principal: AuthenticatedPrincipal,
  ) {
    // 1. Verify subject & level exist in tenant (short read transaction)
    const { subjectName, levelName } = await this.tenantDb.run(tenantId, async (tx) => {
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

      return { subjectName: subject.name, levelName: level.name };
    });

    // 2. Build injection-defended prompt
    const { systemPrompt, userPrompt } = this.promptBuilder.buildQuestionGenerationPrompt(
      dto,
      subjectName,
      levelName,
    );

    // 3. Request LLM generation via AI Gateway outside DB transaction (prevents 20s tx timeouts)
    let generated: { data: AiGeneratedQuestionsResponseDto; usage: unknown };
    try {
      generated = await this.aiGateway.executeJsonGeneration(
        tenantId,
        'GENERATE_QUESTIONS',
        {
          systemPrompt,
          userPrompt,
          metadata: {
            topic: dto.topic,
            draftType: 'QUESTION',
            language: dto.language,
          },
        },
        aiGeneratedQuestionsResponseSchema,
        principal,
      );
    } catch (firstAttemptError: unknown) {
      const msg =
        firstAttemptError instanceof Error ? firstAttemptError.message : String(firstAttemptError);
      // Do not retry authorization / PII / rate-limit errors
      if (
        firstAttemptError instanceof Error &&
        (firstAttemptError.name === 'ForbiddenException' ||
          firstAttemptError.name === 'HttpException' ||
          msg.toLowerCase().includes('pii') ||
          msg.toLowerCase().includes('disabled') ||
          msg.toLowerCase().includes('cap exceeded') ||
          msg.toLowerCase().includes('rate limit'))
      ) {
        throw firstAttemptError;
      }
      // Retry once on schema/json errors
      try {
        generated = await this.aiGateway.executeJsonGeneration(
          tenantId,
          'GENERATE_QUESTIONS_RETRY',
          {
            systemPrompt,
            userPrompt: `${userPrompt}\n\nNote: Ensure strict adherence to JSON schema.`,
            metadata: {
              topic: dto.topic,
              draftType: 'QUESTION',
              language: dto.language,
            },
          },
          aiGeneratedQuestionsResponseSchema,
          principal,
        );
      } catch {
        throw new BadRequestException(`Question generation failed validation: ${msg}`);
      }
    }

    // 4. Sanitize rich text in questions and options
    const cleanQuestions = generated.data.questions.map((q) => ({
      ...q,
      questionText: sanitizeOnlineExamHtml(q.questionText),
      options: q.options?.map((opt) => ({
        ...opt,
        text: sanitizeOnlineExamHtml(opt.text),
      })),
      tags: Array.from(new Set([...(q.tags || []), 'ai-generated'])),
    }));

    // 5. Persist draft & audit log atomically in a single tenant transaction
    return this.tenantDb.run(tenantId, async (tx) => {
      const draft = await tx.aiDraft.create({
        data: {
          tenantId,
          authorId: principal.userId,
          type: AiDraftType.QUESTION,
          status: AiDraftStatus.PENDING_REVIEW,
          subjectId: dto.subjectId,
          levelId: dto.levelId,
          title: `AI Generated Questions: ${dto.topic}`,
          content: { questions: cleanQuestions },
          metadata: {
            topic: dto.topic,
            difficulty: dto.difficulty,
            language: dto.language,
            questionType: dto.type,
            requestedCount: dto.count,
            generatedCount: cleanQuestions.length,
            label: 'AI-generated',
            tokenUsage: generated.usage as Prisma.InputJsonValue,
          } as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'AI_QUESTIONS_DRAFT_CREATED',
        entityType: 'AiDraft',
        entityId: draft.id,
      });

      return draft;
    });
  }

  /**
   * Approves a question draft after teacher review and persists it to the Question Bank.
   */
  async approveQuestionDraft(
    tenantId: string,
    draftId: string,
    principal: AuthenticatedPrincipal,
    editedContent?: AiGeneratedQuestionsResponseDto,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const draft = await tx.aiDraft.findFirst({
        where: { tenantId, id: draftId },
      });

      if (!draft) {
        throw new NotFoundException('AI Draft not found');
      }

      if (draft.type !== AiDraftType.QUESTION) {
        throw new BadRequestException('Draft is not a question draft');
      }

      if (draft.status !== AiDraftStatus.PENDING_REVIEW) {
        throw new BadRequestException(`Draft cannot be approved from status ${draft.status}`);
      }

      const rawDraftContent = draft.content as {
        questions?: AiGeneratedQuestionsResponseDto['questions'];
      } | null;
      const questionsToPersist = editedContent?.questions ?? rawDraftContent?.questions ?? [];

      if (!Array.isArray(questionsToPersist) || questionsToPersist.length === 0) {
        throw new BadRequestException('No questions found in draft to approve');
      }

      const persistedQuestionIds: string[] = [];
      const draftMeta = draft.metadata as { language?: string } | null;

      for (const q of questionsToPersist) {
        const cleanQuestionText = sanitizeOnlineExamHtml(q.questionText);
        const cleanOptions = q.options?.map((opt) => ({
          id: opt.id,
          text: sanitizeOnlineExamHtml(opt.text),
        }));

        // Insert into question_bank_items
        const questionItem = await tx.questionBankItem.create({
          data: {
            tenantId,
            subjectId: draft.subjectId!,
            levelId: draft.levelId!,
            type: q.type as QuestionType,
            difficulty: q.difficulty as QuestionDifficulty,
            language: draftMeta?.language === 'BANGLA' ? QuestionLanguage.BN : QuestionLanguage.EN,
            tags: Array.from(new Set([...(q.tags || []), 'ai-generated'])),
            questionText: cleanQuestionText,
            ...(cleanOptions
              ? { optionsJson: cleanOptions as unknown as Prisma.InputJsonValue }
              : {}),
            defaultPoints: q.points || 1.0,
            version: 1,
            isActive: true,
            authorId: principal.userId,
          },
        });

        // Insert restricted answer key into question_answer_keys
        if (q.answerKey) {
          await tx.questionAnswerKey.create({
            data: {
              tenantId,
              questionId: questionItem.id,
              correctOptionIds: q.answerKey.correctOptionIds || [],
              explanation: q.answerKey.explanation || null,
              sampleAnswer: q.answerKey.sampleAnswer || null,
            },
          });
        }

        persistedQuestionIds.push(questionItem.id);
      }

      // Update draft status to APPROVED
      const updatedDraft = await tx.aiDraft.update({
        where: { tenantId_id: { tenantId, id: draftId } },
        data: {
          status: AiDraftStatus.APPROVED,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
        },
      });

      // Record audit log
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'AI_QUESTIONS_DRAFT_APPROVED',
        entityType: 'AiDraft',
        entityId: draftId,
      });

      return {
        draft: updatedDraft,
        persistedQuestionsCount: persistedQuestionIds.length,
        questionIds: persistedQuestionIds,
      };
    });
  }

  /**
   * Rejects an AI draft with an optional teacher reason.
   */
  async rejectDraft(
    tenantId: string,
    draftId: string,
    rejectionReason: string | undefined,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const draft = await tx.aiDraft.findFirst({
        where: { tenantId, id: draftId },
      });

      if (!draft) {
        throw new NotFoundException('AI Draft not found');
      }

      if (draft.status !== AiDraftStatus.PENDING_REVIEW) {
        throw new BadRequestException(`Draft cannot be rejected from status ${draft.status}`);
      }

      const updated = await tx.aiDraft.update({
        where: { tenantId_id: { tenantId, id: draftId } },
        data: {
          status: AiDraftStatus.REJECTED,
          rejectionReason: rejectionReason?.trim() ?? null,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'AI_DRAFT_REJECTED',
        entityType: 'AiDraft',
        entityId: draftId,
      });

      return updated;
    });
  }

  /**
   * Resolves draft type for unified draft review routing without bypassing tenant isolation.
   */
  async getDraftType(tenantId: string, draftId: string): Promise<AiDraftType> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const draft = await tx.aiDraft.findFirst({
        where: { tenantId, id: draftId },
        select: { type: true },
      });
      if (!draft) {
        throw new NotFoundException('AI Draft not found');
      }
      return draft.type;
    });
  }

  /**
   * Lists AI drafts with pagination, search, and status filter.
   */
  async listDrafts(
    tenantId: string,
    query: {
      type?: AiDraftType | undefined;
      status?: AiDraftStatus | undefined;
      search?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const where: Record<string, unknown> = { tenantId };
      if (query.type) where.type = query.type;
      if (query.status) where.status = query.status;
      if (query.search) {
        where.title = { contains: query.search, mode: 'insensitive' };
      }

      const [items, total] = await Promise.all([
        tx.aiDraft.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        tx.aiDraft.count({ where }),
      ]);

      return {
        items,
        meta: {
          total,
          totalItems: total,
          page,
          limit,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    });
  }
}
