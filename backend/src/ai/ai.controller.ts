import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import { AiService } from './ai.service.js';
import type {
  GenerateQuestionsDto,
  GenerateLessonPlanDto,
  PredictAtRiskDto,
  ResolveRiskAlertDto,
  GenerateRemarksDto,
  ParentBotQueryDto,
} from './schemas/ai.schema.js';

@Controller('ai')
@UseGuards(JwtAuthGuard, RbacGuard, SubscriptionFeatureGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  /**
   * 1. AI Question Paper Generator
   */
  @Post('generate-questions')
  @HttpCode(HttpStatus.OK)
  @RequireFeature('AI_GENERATOR')
  @RequirePermission('academic', 'create')
  async generateQuestions(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateQuestionsDto,
  ) {
    return this.aiService.generateQuestions(schoolId, userId, dto);
  }

  /**
   * 2. AI Lesson Plan Generator
   */
  @Post('generate-lesson-plan')
  @HttpCode(HttpStatus.OK)
  @RequireFeature('AI_LESSON_GENERATOR')
  @RequirePermission('academic', 'create')
  async generateLessonPlan(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateLessonPlanDto,
  ) {
    return this.aiService.generateLessonPlan(schoolId, userId, dto);
  }

  /**
   * 3. AI At-Risk Student Predictor
   */
  @Post('predict-risk')
  @HttpCode(HttpStatus.OK)
  @RequireFeature('AI_RISK_PREDICTOR')
  @RequirePermission('student', 'view')
  async predictRisk(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: PredictAtRiskDto,
  ) {
    return this.aiService.predictAtRiskStudents(schoolId, dto);
  }

  /**
   * 4. List Active Risk Alerts
   */
  @Get('risk-alerts')
  @RequireFeature('AI_RISK_PREDICTOR')
  @RequirePermission('student', 'view')
  async getRiskAlerts(
    @CurrentUser('schoolId') schoolId: string,
    @Query('resolved') resolved?: string,
  ) {
    return this.aiService.getRiskAlerts(schoolId, resolved === 'true');
  }

  /**
   * 5. Resolve Risk Alert
   */
  @Patch('risk-alerts/:id/resolve')
  @RequireFeature('AI_RISK_PREDICTOR')
  @RequirePermission('student', 'edit')
  async resolveRiskAlert(
    @CurrentUser('schoolId') schoolId: string,
    @Param('id') id: string,
    @Body() dto: ResolveRiskAlertDto,
  ) {
    return this.aiService.resolveRiskAlert(schoolId, id, dto);
  }

  /**
   * 6. AI Report Card Remarks Generator
   */
  @Post('generate-remarks')
  @HttpCode(HttpStatus.OK)
  @RequireFeature('AI_GENERATOR')
  @RequirePermission('exam', 'edit')
  async generateRemarks(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: GenerateRemarksDto,
  ) {
    return this.aiService.generateRemarks(schoolId, userId, dto);
  }

  /**
   * 7. AI Parent Assistant Q&A
   */
  @Post('parent-bot/query')
  @HttpCode(HttpStatus.OK)
  @RequireFeature('AI_PARENT_BOT')
  async parentBotQuery(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: ParentBotQueryDto,
  ) {
    return this.aiService.parentBotQuery(schoolId, dto);
  }
}
