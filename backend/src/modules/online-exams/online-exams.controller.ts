import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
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
import {
  OnlineExamPermissionGuard,
  RequireOnlineExamPermission,
} from './guards/online-exam-permission.guard.js';
import { ONLINE_EXAM_PERMISSIONS } from './online-exams.constants.js';
import { QuestionBankService } from './services/question-bank.service.js';
import { ExamSetupService } from './services/exam-setup.service.js';
import { AttemptFlowService } from './services/attempt-flow.service.js';
import { ScoringService } from './services/scoring.service.js';
import { CheatingSignalsService } from './services/cheating-signals.service.js';
import { ExamStatsService } from './services/exam-stats.service.js';
import { ExamResultsBridgeService } from './services/exam-results-bridge.service.js';
import {
  createQuestionBankItemSchema,
  updateQuestionBankItemSchema,
  questionBankQuerySchema,
} from './dto/question.dto.js';
import {
  createOnlineExamSchema,
  updateOnlineExamSchema,
  addExamQuestionsSchema,
  addQuestionRuleSchema,
  onlineExamQuerySchema,
} from './dto/exam.dto.js';
import {
  startAttemptSchema,
  autosaveAnswersSchema,
  submitAttemptSchema,
  cheatingSignalDtoSchema,
} from './dto/attempt.dto.js';
import { manualGradeSubmissionSchema } from './dto/grading.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('online-exams')
@UseGuards(JwtAuthGuard, RequiresFeatureGuard, OnlineExamPermissionGuard)
@RequiresFeature(APP_FEATURES.ONLINE_EXAMS)
export class OnlineExamsController {
  constructor(
    @Inject(QuestionBankService)
    private readonly questionBankService: QuestionBankService,
    @Inject(ExamSetupService)
    private readonly examSetupService: ExamSetupService,
    @Inject(AttemptFlowService)
    private readonly attemptFlowService: AttemptFlowService,
    @Inject(ScoringService)
    private readonly scoringService: ScoringService,
    @Inject(CheatingSignalsService)
    private readonly cheatingSignalsService: CheatingSignalsService,
    @Inject(ExamStatsService)
    private readonly examStatsService: ExamStatsService,
    @Inject(ExamResultsBridgeService)
    private readonly resultsBridgeService: ExamResultsBridgeService,
  ) {}

  // ============================================================================
  // QUESTION BANK
  // ============================================================================

  @Post('questions')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.QUESTION_MANAGE)
  async createQuestion(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createQuestionBankItemSchema.parse(body);
    return this.questionBankService.createQuestion(principal.tenantId, dto, principal);
  }

  @Get('questions')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.QUESTION_MANAGE)
  async listQuestions(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = questionBankQuerySchema.parse(query);
    return this.questionBankService.listQuestions(principal.tenantId, dto, principal);
  }

  @Get('questions/:id')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.QUESTION_MANAGE)
  async getQuestionById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.questionBankService.getQuestionById(principal.tenantId, id);
  }

  @Put('questions/:id')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.QUESTION_MANAGE)
  async updateQuestion(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateQuestionBankItemSchema.parse(body);
    return this.questionBankService.updateQuestion(principal.tenantId, id, dto, principal);
  }

  @Delete('questions/:id')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.QUESTION_MANAGE)
  async deleteQuestion(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.questionBankService.deleteQuestion(principal.tenantId, id, principal);
  }

  // ============================================================================
  // EXAM SETUP & MANAGEMENT
  // ============================================================================

  @Post('exams')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async createExam(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createOnlineExamSchema.parse(body);
    return this.examSetupService.createExam(principal.tenantId, dto, principal);
  }

  @Get('exams')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async listExams(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = onlineExamQuerySchema.parse(query);
    return this.examSetupService.listExams(principal.tenantId, dto);
  }

  @Get('exams/:id')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async getExamDetails(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.examSetupService.getExamDetails(principal.tenantId, id);
  }

  @Put('exams/:id')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async updateExam(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateOnlineExamSchema.parse(body);
    return this.examSetupService.updateExam(principal.tenantId, id, dto, principal);
  }

  @Post('exams/:id/questions')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async addQuestions(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = addExamQuestionsSchema.parse(body);
    return this.examSetupService.addQuestions(principal.tenantId, id, dto, principal);
  }

  @Post('exams/:id/rules')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async addQuestionRule(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = addQuestionRuleSchema.parse(body);
    return this.examSetupService.addQuestionRule(principal.tenantId, id, dto, principal);
  }

  @Delete('exams/:id/rules/:ruleId')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async deleteQuestionRule(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Param('ruleId') ruleId: string,
  ) {
    const principal = req.user!;
    return this.examSetupService.deleteQuestionRule(principal.tenantId, id, ruleId, principal);
  }

  @Post('exams/:id/publish')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async publishExam(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.examSetupService.publishExam(principal.tenantId, id, principal);
  }

  @Post('exams/:id/close')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async closeExam(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.examSetupService.closeExam(principal.tenantId, id, principal);
  }

  @Post('exams/:id/stats/compute')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async computeExamStats(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.examStatsService.computeExamQuestionStats(principal.tenantId, id);
  }

  @Get('exams/:id/stats')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async getExamStats(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.examStatsService.getExamStats(principal.tenantId, id);
  }

  @Post('exams/:id/sync-results')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async syncResults(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.resultsBridgeService.confirmAndSyncResults(principal.tenantId, id, principal);
  }

  // ============================================================================
  // STUDENT EXAM TAKING & ATTEMPTS
  // ============================================================================

  @Get('student/available')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_TAKE)
  async listAvailableExams(
    @Req() req: RequestWithPrincipal,
    @Query('levelId') levelId: string,
    @Query('sectionId') sectionId?: string,
  ) {
    const principal = req.user!;
    return this.examSetupService.listAvailableExamsForStudent(
      principal.tenantId,
      levelId,
      sectionId,
    );
  }

  @Post('attempts/:examId/start')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_TAKE)
  async startAttempt(
    @Req() req: RequestWithPrincipal,
    @Param('examId') examId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = startAttemptSchema.parse(body || {});
    return this.attemptFlowService.startAttempt(
      principal.tenantId,
      examId,
      dto,
      principal,
      req.ip,
      req.headers['user-agent'],
    );
  }

  @Get('attempts/:attemptId/resume')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_TAKE)
  async resumeAttempt(@Req() req: RequestWithPrincipal, @Param('attemptId') attemptId: string) {
    const principal = req.user!;
    return this.attemptFlowService.resumeAttempt(principal.tenantId, attemptId, principal);
  }

  @Post('attempts/:attemptId/autosave')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_TAKE)
  async autosave(
    @Req() req: RequestWithPrincipal,
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = autosaveAnswersSchema.parse(body);
    return this.attemptFlowService.autosaveAnswers(principal.tenantId, attemptId, dto, principal);
  }

  @Post('attempts/:attemptId/submit')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_TAKE)
  async submitAttempt(
    @Req() req: RequestWithPrincipal,
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = submitAttemptSchema.parse(body);
    return this.attemptFlowService.submitAttempt(principal.tenantId, attemptId, dto, principal);
  }

  @Post('attempts/:attemptId/signals')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_TAKE)
  async recordTelemetry(
    @Req() req: RequestWithPrincipal,
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = cheatingSignalDtoSchema.parse(body);
    return this.cheatingSignalsService.recordSignal(principal.tenantId, attemptId, dto);
  }

  @Get('attempts/:attemptId/result')
  async getAttemptResult(@Req() req: RequestWithPrincipal, @Param('attemptId') attemptId: string) {
    const principal = req.user!;
    return this.attemptFlowService.getAttemptResult(principal.tenantId, attemptId, principal);
  }

  // ============================================================================
  // TEACHER GRADING & PROCTORING
  // ============================================================================

  @Get('grading/queue')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_GRADE)
  async getGradingQueue(@Req() req: RequestWithPrincipal, @Query('examId') examId?: string) {
    const principal = req.user!;
    return this.scoringService.getManualGradingQueue(principal.tenantId, examId);
  }

  @Post('grading/:attemptId/grade-answer')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_GRADE)
  async gradeAnswer(
    @Req() req: RequestWithPrincipal,
    @Param('attemptId') attemptId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = manualGradeSubmissionSchema.parse(body);
    return this.scoringService.gradeShortAnswer(
      principal.tenantId,
      attemptId,
      dto.questionId,
      dto.score,
      dto.feedback ?? undefined,
      principal,
    );
  }

  @Get('exams/:id/proctoring-attempts')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async listProctoringAttempts(@Req() req: RequestWithPrincipal, @Param('id') examId: string) {
    const principal = req.user!;
    return this.cheatingSignalsService.listAttemptsForProctoring(principal.tenantId, examId);
  }

  @Get('proctoring/:attemptId/signals')
  @RequireOnlineExamPermission(ONLINE_EXAM_PERMISSIONS.EXAM_MANAGE)
  async getProctoringSignals(
    @Req() req: RequestWithPrincipal,
    @Param('attemptId') attemptId: string,
  ) {
    const principal = req.user!;
    return this.cheatingSignalsService.getSignalsForAttempt(principal.tenantId, attemptId);
  }
}
