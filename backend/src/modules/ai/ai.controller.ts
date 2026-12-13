import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { RequiresFeature } from '../../core/feature-flags/requires-feature.decorator.js';
import { APP_FEATURES } from '../../core/feature-flags/feature-flags.types.js';
import { RequiresFeatureGuard } from '../../core/feature-flags/requires-feature.guard.js';
import { AiPermissionGuard, RequireAiPermission } from './guards/ai-permission.guard.js';
import { AI_PERMISSIONS } from './ai.constants.js';
import { QuestionGeneratorService } from './services/question-generator.service.js';
import { LessonPlanGeneratorService } from './services/lesson-plan-generator.service.js';
import { RiskIndicatorService } from './services/risk-indicator.service.js';
import { AnalyticsSummaryService } from './services/analytics-summary.service.js';
import { AiSettingsService } from './services/ai-settings.service.js';
import { AiGatewayService } from './services/ai-gateway.service.js';
import { generateQuestionsRequestSchema } from './dto/generate-questions.dto.js';
import { generateLessonPlanRequestSchema } from './dto/generate-lesson-plan.dto.js';
import {
  approveDraftBodySchema,
  computeStudentRiskBodySchema,
  queryAiDraftsSchema,
  queryClassInsightsSchema,
  reviewDraftSchema,
  updateAiTenantSettingsSchema,
} from './dto/draft-review.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('ai')
@UseGuards(JwtAuthGuard, RequiresFeatureGuard, AiPermissionGuard)
@RequiresFeature(APP_FEATURES.AI_FEATURES)
export class AiController {
  constructor(
    private readonly questionGenerator: QuestionGeneratorService,
    private readonly lessonPlanGenerator: LessonPlanGeneratorService,
    private readonly riskIndicator: RiskIndicatorService,
    private readonly analyticsSummary: AnalyticsSummaryService,
    private readonly aiSettings: AiSettingsService,
    private readonly aiGateway: AiGatewayService,
  ) {}

  // ============================================================================
  // QUESTION GENERATOR
  // ============================================================================

  @Post('questions/generate')
  @RequireAiPermission(AI_PERMISSIONS.AI_USE)
  async generateQuestions(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = generateQuestionsRequestSchema.parse(body);
    return this.questionGenerator.generateQuestions(principal.tenantId, dto, principal);
  }

  // ============================================================================
  // LESSON PLAN GENERATOR
  // ============================================================================

  @Post('lesson-plans/generate')
  @RequireAiPermission(AI_PERMISSIONS.AI_USE)
  async generateLessonPlan(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = generateLessonPlanRequestSchema.parse(body);
    return this.lessonPlanGenerator.generateLessonPlan(principal.tenantId, dto, principal);
  }

  // ============================================================================
  // DRAFT REVIEW & APPROVAL (HUMAN-IN-THE-LOOP)
  // ============================================================================

  @Get('drafts')
  @RequireAiPermission(AI_PERMISSIONS.AI_REVIEW)
  async listDrafts(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const validatedQuery = queryAiDraftsSchema.parse(query);
    return this.questionGenerator.listDrafts(principal.tenantId, validatedQuery);
  }

  @Post('drafts/:id/approve')
  @RequireAiPermission(AI_PERMISSIONS.AI_REVIEW)
  async approveDraft(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body?: unknown,
  ) {
    const principal = req.user!;
    const parsed = approveDraftBodySchema.parse(body ?? {});
    const draftType = await this.questionGenerator.getDraftType(principal.tenantId, id);
    if (draftType === 'LESSON_PLAN') {
      return this.lessonPlanGenerator.approveLessonPlan(principal.tenantId, id, principal);
    }
    return this.questionGenerator.approveQuestionDraft(
      principal.tenantId,
      id,
      principal,
      parsed.editedContent as Parameters<QuestionGeneratorService['approveQuestionDraft']>[3],
    );
  }

  @Post('drafts/:id/reject')
  @RequireAiPermission(AI_PERMISSIONS.AI_REVIEW)
  async rejectDraft(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const parsed = reviewDraftSchema.parse(body);
    return this.questionGenerator.rejectDraft(
      principal.tenantId,
      id,
      parsed.rejectionReason ?? undefined,
      principal,
    );
  }

  // ============================================================================
  // STUDENT PERFORMANCE RISK INDICATOR (IN-PROCESS, NO EXTERNAL AI)
  // ============================================================================

  @Post('insights/risk/compute/:studentId')
  @RequireAiPermission(AI_PERMISSIONS.INSIGHTS_READ)
  async computeRisk(
    @Req() req: RequestWithPrincipal,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() body?: unknown,
  ) {
    const principal = req.user!;
    const parsed = body ? computeStudentRiskBodySchema.parse(body) : undefined;
    return this.riskIndicator.computeStudentRisk(
      principal.tenantId,
      studentId,
      principal,
      parsed as Parameters<RiskIndicatorService['computeStudentRisk']>[3],
    );
  }

  @Get('insights/risk/:studentId')
  @RequireAiPermission(AI_PERMISSIONS.INSIGHTS_READ)
  async getStudentRisk(
    @Req() req: RequestWithPrincipal,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const principal = req.user!;
    return this.riskIndicator.getStudentRiskSnapshot(principal.tenantId, studentId, principal);
  }

  // ============================================================================
  // ANALYTICS SUMMARIES (IN-PROCESS / SQL, NO EXTERNAL AI)
  // ============================================================================

  @Get('insights/class/:levelId')
  @RequireAiPermission(AI_PERMISSIONS.INSIGHTS_READ)
  async getClassPerformance(
    @Req() req: RequestWithPrincipal,
    @Param('levelId', ParseUUIDPipe) levelId: string,
    @Query() query: unknown,
  ) {
    const principal = req.user!;
    const { sectionId } = queryClassInsightsSchema.parse(query ?? {});
    return this.analyticsSummary.getClassPerformanceAnalytics(
      principal.tenantId,
      levelId,
      sectionId,
    );
  }

  // ============================================================================
  // TENANT AI SETTINGS & COST CAP (ADMIN)
  // ============================================================================

  @Get('settings')
  @RequireAiPermission(AI_PERMISSIONS.AI_ADMIN)
  async getSettings(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.aiSettings.getSettings(principal.tenantId);
  }

  @Put('settings')
  @RequireAiPermission(AI_PERMISSIONS.AI_ADMIN)
  async updateSettings(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = updateAiTenantSettingsSchema.parse(body);
    return this.aiSettings.updateSettings(principal.tenantId, dto, principal);
  }

  @Get('usage')
  @RequireAiPermission(AI_PERMISSIONS.AI_ADMIN)
  async getUsageSummary(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.aiGateway.getTenantUsageSummary(principal.tenantId);
  }
}
