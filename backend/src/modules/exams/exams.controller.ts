import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  ApproveAmendmentSchema,
  BulkMarksEntrySchema,
  CreateExamScheduleSchema,
  CreateExamSchema,
  PublishResultsSchema,
  RequestAmendmentSchema,
  ReviewMarksSubmissionSchema,
  VerifyResultQuerySchema,
} from './dto/exams.dto.js';
import { ExamPermissionGuard, RequireExamPermission } from './guards/exam-permission.guard.js';
import { ExamQueueService } from './services/exam-queue.service.js';
import { ExamSetupService } from './services/exam-setup.service.js';
import { MarksEntryService } from './services/marks-entry.service.js';
import { ReportCardPdfService } from './services/report-card-pdf.service.js';
import { ResultsAmendmentService } from './services/results-amendment.service.js';
import { ResultsComputationService } from './services/results-computation.service.js';
import { ResultsPublishService } from './services/results-publish.service.js';

interface RequestWithPrincipal extends Request {
  user: AuthenticatedPrincipal;
}

@Controller('exams')
export class ExamsController {
  constructor(
    @Inject(ExamSetupService)
    private readonly setupService: ExamSetupService,
    @Inject(MarksEntryService)
    private readonly marksEntryService: MarksEntryService,
    @Inject(ResultsComputationService)
    private readonly computationService: ResultsComputationService,
    @Inject(ResultsPublishService)
    private readonly publishService: ResultsPublishService,
    @Inject(ResultsAmendmentService)
    private readonly amendmentService: ResultsAmendmentService,
    @Inject(ReportCardPdfService)
    private readonly reportCardPdfService: ReportCardPdfService,
    @Inject(ExamQueueService)
    private readonly queueService: ExamQueueService,
  ) {}

  // --------------------------------------------------------------------------
  // Public Endpoint: Report Card Verification
  // --------------------------------------------------------------------------
  @Get('results/public/verify')
  @RateLimit({ max: 30, ttlMs: 60000, isSensitive: true })
  async verifyPublicResult(@Query() query: Record<string, unknown>) {
    const parsed = VerifyResultQuerySchema.safeParse(query);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Invalid verification query parameters',
        errors: parsed.error.format(),
      });
    }

    return this.publishService.verifyPublicResult(
      parsed.data.code,
      parsed.data.sig,
      parsed.data.tenantId,
    );
  }

  // --------------------------------------------------------------------------
  // Exam Setup Endpoints
  // --------------------------------------------------------------------------
  @Post()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('exam.manage')
  async createExam(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = CreateExamSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for exam creation',
        errors: parsed.error.format(),
      });
    }

    return this.setupService.createExam(req.user.tenantId, parsed.data, req.user);
  }

  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.read')
  async listExams(
    @Req() req: RequestWithPrincipal,
    @Query('academicYearId') academicYearId?: string,
  ) {
    return this.setupService.listExams(req.user.tenantId, academicYearId);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.read')
  async getExamById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.setupService.getExamById(req.user.tenantId, id);
  }

  @Post('schedules')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('exam.manage')
  async createExamSchedule(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = CreateExamScheduleSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for exam schedule',
        errors: parsed.error.format(),
      });
    }

    return this.setupService.createExamSchedule(req.user.tenantId, parsed.data, req.user);
  }

  @Get(':id/schedules')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.read')
  async listExamSchedules(
    @Req() req: RequestWithPrincipal,
    @Param('id') examId: string,
    @Query('levelId') levelId?: string,
    @Query('sectionId') sectionId?: string,
  ) {
    return this.setupService.listExamSchedules(req.user.tenantId, examId, levelId, sectionId);
  }

  // --------------------------------------------------------------------------
  // Marks Entry Endpoints
  // --------------------------------------------------------------------------
  @Post('marks/bulk')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('marks.enter')
  async enterMarksBulk(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = BulkMarksEntrySchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for bulk marks entry',
        errors: parsed.error.format(),
      });
    }

    return this.marksEntryService.enterMarksBulk(req.user.tenantId, parsed.data, req.user);
  }

  @Get('schedules/:scheduleId/marks')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('marks.enter')
  async getMarksForSchedule(
    @Req() req: RequestWithPrincipal,
    @Param('scheduleId') scheduleId: string,
  ) {
    return this.marksEntryService.getMarksForSchedule(req.user.tenantId, scheduleId);
  }

  @Post('marks/review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('marks.review')
  async reviewMarksSubmission(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = ReviewMarksSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for marks review',
        errors: parsed.error.format(),
      });
    }

    return this.marksEntryService.reviewMarksSubmission(req.user.tenantId, parsed.data, req.user);
  }

  // --------------------------------------------------------------------------
  // Results & Publication Endpoints
  // --------------------------------------------------------------------------
  @Post('results/publish')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.publish')
  async publishResults(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = PublishResultsSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for publish results',
        errors: parsed.error.format(),
      });
    }

    return this.publishService.publishResults(req.user.tenantId, parsed.data, req.user);
  }

  @Get(':id/tabulation')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.read')
  async getTabulationSheet(
    @Req() req: RequestWithPrincipal,
    @Param('id') examId: string,
    @Query('levelId') levelId: string,
    @Query('sectionId') sectionId?: string,
  ) {
    if (!levelId) {
      throw new BadRequestException('levelId query parameter is required');
    }
    return this.computationService.getTabulationSheet(
      req.user.tenantId,
      examId,
      levelId,
      sectionId,
    );
  }

  @Get(':id/results/students/:studentId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.read')
  async getStudentExamResult(
    @Req() req: RequestWithPrincipal,
    @Param('id') examId: string,
    @Param('studentId') studentId: string,
  ) {
    return this.publishService.getStudentExamResult(req.user.tenantId, examId, studentId, req.user);
  }

  @Get(':id/results/students/:studentId/pdf')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.read')
  async downloadReportCardPdf(
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
    @Param('id') examId: string,
    @Param('studentId') studentId: string,
    @Query('inline') inline?: string,
  ) {
    const pdfBuffer = await this.reportCardPdfService.generateReportCardPdf(
      req.user.tenantId,
      examId,
      studentId,
      req.user,
    );

    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="report_card_${examId}_${studentId}.pdf"`,
    );
    res.send(pdfBuffer);
  }

  // --------------------------------------------------------------------------
  // Result Amendments Endpoints (Maker-Checker Segregation)
  // --------------------------------------------------------------------------
  @Post('results/amend/request')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.amend')
  async requestAmendment(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = RequestAmendmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for amendment request',
        errors: parsed.error.format(),
      });
    }

    return this.amendmentService.requestAmendment(req.user.tenantId, parsed.data, req.user);
  }

  @Post('results/amend/approve')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.amend')
  async approveAmendment(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const parsed = ApproveAmendmentSchema.safeParse(body);
    if (!parsed.success) {
      throw new BadRequestException({
        message: 'Validation failed for amendment approval',
        errors: parsed.error.format(),
      });
    }

    return this.amendmentService.approveAmendment(req.user.tenantId, parsed.data, req.user);
  }

  @Get('results/amend/list')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.amend')
  async listAmendments(@Req() req: RequestWithPrincipal, @Query('examId') examId?: string) {
    return this.amendmentService.listAmendments(req.user.tenantId, examId);
  }

  @Post(':id/report-cards/bulk-generate')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ExamPermissionGuard)
  @RequireExamPermission('results.publish')
  async bulkGenerateReportCards(
    @Req() req: RequestWithPrincipal,
    @Param('id') examId: string,
    @Body('sectionId') sectionId?: string,
  ) {
    return this.queueService.processBulkReportCards({
      tenantId: req.user.tenantId,
      examId,
      ...(sectionId ? { sectionId } : {}),
      actorId: req.user.userId,
    });
  }
}
