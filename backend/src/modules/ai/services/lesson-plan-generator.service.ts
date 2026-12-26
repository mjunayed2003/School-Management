import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { AiDraftStatus, AiDraftType, type Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { AiGatewayService } from './ai-gateway.service.js';
import { PromptBuilderService } from './prompt-builder.service.js';
import {
  type GenerateLessonPlanRequestDto,
  aiGeneratedLessonPlanSchema,
  type AiGeneratedLessonPlanDto,
} from '../dto/generate-lesson-plan.dto.js';
import { sanitizeOnlineExamHtml } from '../../online-exams/utils/html-sanitizer.util.js';

@Injectable()
export class LessonPlanGeneratorService {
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
   * Generates a pedagogical lesson plan draft.
   * Feeds the lesson-plan module only upon explicit teacher approval.
   */
  async generateLessonPlan(
    tenantId: string,
    dto: GenerateLessonPlanRequestDto,
    principal: AuthenticatedPrincipal,
  ) {
    // 1. Verify subject & level exist (short read transaction)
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

    // 2. Build prompt
    const { systemPrompt, userPrompt } = this.promptBuilder.buildLessonPlanPrompt(
      dto,
      subjectName,
      levelName,
    );

    // 3. Request generation from AI Gateway outside DB transaction (prevents 20s tx timeouts)
    const generated = await this.aiGateway.executeJsonGeneration(
      tenantId,
      'GENERATE_LESSON_PLAN',
      {
        systemPrompt,
        userPrompt,
        metadata: {
          topic: dto.topic,
          draftType: 'LESSON_PLAN',
          language: dto.language,
        },
      },
      aiGeneratedLessonPlanSchema,
      principal,
    );

    // 4. Sanitize text fields
    const cleanPlan: AiGeneratedLessonPlanDto = {
      ...generated.data,
      title: sanitizeOnlineExamHtml(generated.data.title),
      starterActivity: sanitizeOnlineExamHtml(generated.data.starterActivity),
      plenary: sanitizeOnlineExamHtml(generated.data.plenary),
      assessmentMethod: sanitizeOnlineExamHtml(generated.data.assessmentMethod),
      mainActivities: generated.data.mainActivities.map((act) => ({
        ...act,
        description: sanitizeOnlineExamHtml(act.description),
      })),
    };

    // 5. Persist draft & audit log atomically in a single tenant transaction
    return this.tenantDb.run(tenantId, async (tx) => {
      const draft = await tx.aiDraft.create({
        data: {
          tenantId,
          authorId: principal.userId,
          type: AiDraftType.LESSON_PLAN,
          status: AiDraftStatus.PENDING_REVIEW,
          subjectId: dto.subjectId,
          levelId: dto.levelId,
          title: cleanPlan.title,
          content: cleanPlan as unknown as Prisma.InputJsonValue,
          metadata: {
            topic: dto.topic,
            durationMinutes: dto.durationMinutes,
            language: dto.language,
            label: 'AI-generated',
            tokenUsage: generated.usage,
          } as unknown as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'AI_LESSON_PLAN_DRAFT_CREATED',
        entityType: 'AiDraft',
        entityId: draft.id,
      });

      return draft;
    });
  }

  /**
   * Approves an AI lesson plan draft after human teacher review.
   */
  async approveLessonPlan(tenantId: string, draftId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const draft = await tx.aiDraft.findFirst({
        where: { tenantId, id: draftId },
      });

      if (!draft) {
        throw new NotFoundException('AI Draft not found');
      }

      if (draft.type !== AiDraftType.LESSON_PLAN) {
        throw new BadRequestException('Draft is not a lesson plan draft');
      }

      if (draft.status !== AiDraftStatus.PENDING_REVIEW) {
        throw new BadRequestException(`Draft cannot be approved from status ${draft.status}`);
      }

      const updated = await tx.aiDraft.update({
        where: { tenantId_id: { tenantId, id: draftId } },
        data: {
          status: AiDraftStatus.APPROVED,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'AI_LESSON_PLAN_DRAFT_APPROVED',
        entityType: 'AiDraft',
        entityId: draftId,
      });

      return updated;
    });
  }
}
