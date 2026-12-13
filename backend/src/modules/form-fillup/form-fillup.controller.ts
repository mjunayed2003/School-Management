import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  FormFillupPermissionGuard,
  RequireFormFillupPermission,
} from './guards/form-fillup-permission.guard.js';
import { SubjectCombinationsService } from './services/subject-combinations.service.js';
import { BoardRegistrationService } from './services/board-registration.service.js';
import { FormFillupService } from './services/form-fillup.service.js';
import { AdmitCardService } from './services/admit-card.service.js';
import { BoardExportService } from './services/board-export.service.js';
import { CreateSubjectCombinationDto } from './dto/subject-combination.dto.js';
import { SubmitStudentSubjectChoiceDto } from './dto/student-subject-choice.dto.js';
import { UpsertBoardRegistrationDto } from './dto/board-registration.dto.js';
import { CreateFormFillupWindowDto } from './dto/form-fillup-window.dto.js';
import {
  RecordFormFillupPaymentDto,
  ReviewFormFillupDto,
  SubmitFormFillupDto,
} from './dto/form-fillup.dto.js';
import { IssueAdmitCardDto, ReissueAdmitCardDto } from './dto/admit-card.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('form-fillup')
export class FormFillupController {
  constructor(
    @Inject(SubjectCombinationsService)
    private readonly combinationsService: SubjectCombinationsService,
    @Inject(BoardRegistrationService)
    private readonly boardRegistrationService: BoardRegistrationService,
    @Inject(FormFillupService)
    private readonly formFillupService: FormFillupService,
    @Inject(AdmitCardService)
    private readonly admitCardService: AdmitCardService,
    @Inject(BoardExportService)
    private readonly boardExportService: BoardExportService,
  ) {}

  // ==========================================================================
  // Subject Combinations
  // ==========================================================================

  @Post('combinations')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.review')
  async createCombination(
    @Req() req: RequestWithPrincipal,
    @Body() dto: CreateSubjectCombinationDto,
  ) {
    const principal = req.user!;
    return this.combinationsService.createCombination(principal.tenantId, dto, principal);
  }

  @Get('combinations')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listCombinations(@Req() req: RequestWithPrincipal, @Query('stream') stream?: string) {
    const principal = req.user!;
    return this.combinationsService.listCombinations(principal.tenantId, stream);
  }

  @Get('combinations/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getCombination(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    return this.combinationsService.getCombinationById(principal.tenantId, id);
  }

  @Post('choices')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.submit')
  async submitChoice(@Req() req: RequestWithPrincipal, @Body() dto: SubmitStudentSubjectChoiceDto) {
    const principal = req.user!;
    return this.combinationsService.validateAndSaveStudentChoice(
      principal.tenantId,
      dto,
      principal,
    );
  }

  @Post('choices/:id/approve')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.review')
  async approveChoice(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    return this.combinationsService.approveStudentChoice(principal.tenantId, id, principal.userId);
  }

  // ==========================================================================
  // Board Registrations
  // ==========================================================================

  @Post('board-registrations')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.review')
  async upsertBoardRegistration(
    @Req() req: RequestWithPrincipal,
    @Body() dto: UpsertBoardRegistrationDto,
  ) {
    const principal = req.user!;
    return this.boardRegistrationService.upsertRegistration(
      principal.tenantId,
      dto,
      principal.userId,
    );
  }

  @Get('board-registrations/:studentId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getBoardRegistration(
    @Req() req: RequestWithPrincipal,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('examType') examType?: string,
  ) {
    const principal = req.user!;
    return this.boardRegistrationService.getRegistration(
      principal.tenantId,
      studentId,
      examType,
      principal,
    );
  }

  // ==========================================================================
  // Form Fill-up Windows
  // ==========================================================================

  @Post('windows')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.review')
  async createWindow(@Req() req: RequestWithPrincipal, @Body() dto: CreateFormFillupWindowDto) {
    const principal = req.user!;
    return this.formFillupService.createWindow(principal.tenantId, dto, principal);
  }

  @Get('windows')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listWindows(@Req() req: RequestWithPrincipal, @Query('examType') examType?: string) {
    const principal = req.user!;
    return this.formFillupService.listWindows(principal.tenantId, examType);
  }

  @Get('windows/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getWindow(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    return this.formFillupService.getWindowById(principal.tenantId, id);
  }

  // ==========================================================================
  // Eligibility Check & Form Fill-up Process
  // ==========================================================================

  @Get('eligibility')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async checkEligibility(
    @Req() req: RequestWithPrincipal,
    @Query('studentId') studentId: string,
    @Query('windowId') windowId: string,
  ) {
    if (!studentId || !windowId) {
      throw new BadRequestException('studentId and windowId query params are required');
    }
    const principal = req.user!;
    return this.formFillupService.checkEligibility(
      principal.tenantId,
      studentId,
      windowId,
      principal,
    );
  }

  @Post('forms')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.submit')
  async submitForm(@Req() req: RequestWithPrincipal, @Body() dto: SubmitFormFillupDto) {
    const principal = req.user!;
    return this.formFillupService.submitFormFillup(principal.tenantId, dto, principal);
  }

  @Get('forms')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listForms(
    @Req() req: RequestWithPrincipal,
    @Query('windowId') windowId?: string,
    @Query('studentId') studentId?: string,
    @Query('limit') limit?: string,
  ) {
    const principal = req.user!;
    const parsedLimit = limit ? Number.parseInt(limit, 10) : undefined;
    return this.formFillupService.listFormFillups(
      principal.tenantId,
      windowId,
      studentId,
      principal,
      Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    );
  }

  @Get('forms/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getForm(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    return this.formFillupService.getFormFillupById(principal.tenantId, id, principal);
  }

  @Post('forms/:id/review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.review')
  async reviewForm(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewFormFillupDto,
  ) {
    const principal = req.user!;
    return this.formFillupService.reviewFormFillup(principal.tenantId, id, dto, principal);
  }

  @Post('forms/:id/pay')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.submit')
  async payForm(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordFormFillupPaymentDto,
  ) {
    const principal = req.user!;
    return this.formFillupService.recordPayment(principal.tenantId, id, dto, principal);
  }

  // ==========================================================================
  // Admit Cards
  // ==========================================================================

  @Post('admit-cards')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('admitcard.issue')
  async issueAdmitCard(@Req() req: RequestWithPrincipal, @Body() dto: IssueAdmitCardDto) {
    const principal = req.user!;
    return this.admitCardService.issueAdmitCard(principal.tenantId, dto, principal);
  }

  @Post('admit-cards/:id/reissue')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('admitcard.issue')
  async reissueAdmitCard(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReissueAdmitCardDto,
  ) {
    const principal = req.user!;
    return this.admitCardService.reissueAdmitCard(principal.tenantId, id, dto, principal);
  }

  @Get('admit-cards/:id/pdf')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async downloadAdmitCardPdf(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const pdfBuffer = await this.admitCardService.generateAdmitCardPdf(
      principal.tenantId,
      id,
      principal,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="admit-card-${id}.pdf"`);
    res.send(pdfBuffer);
  }

  @Get('admit-cards/verify/:token')
  async verifyAdmitCard(
    @Req() req: RequestWithPrincipal,
    @Param('token') token: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const tenantId = req.user?.tenantId ?? tenantQuery;
    if (!tenantId) {
      throw new BadRequestException('tenantId is required to verify admit card');
    }
    return this.admitCardService.verifyAdmitCardToken(tenantId, token);
  }

  // ==========================================================================
  // Board Submission Export
  // ==========================================================================

  @Get('export/board-submission')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, FormFillupPermissionGuard)
  @RequireFormFillupPermission('formfillup.export')
  async exportBoardSubmission(
    @Req() req: RequestWithPrincipal,
    @Query('windowId') windowId: string,
    @Query('format') format?: 'CSV' | 'XLSX',
    @Res() res?: Response,
  ) {
    if (!windowId) {
      throw new BadRequestException('windowId query param is required');
    }

    const principal = req.user!;
    const exportResult = await this.boardExportService.exportBoardSubmission(
      principal.tenantId,
      { windowId, format: format ?? 'CSV' },
      principal,
    );

    if (res) {
      res.setHeader('Content-Type', exportResult.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${exportResult.filename}"`);
      res.setHeader('X-File-Hash', exportResult.fileHash);
      res.setHeader('X-Watermark', exportResult.watermark);
      res.send(exportResult.fileContent);
      return;
    }

    return exportResult;
  }
}
