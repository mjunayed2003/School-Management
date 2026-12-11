import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
  Ip,
  Headers,
} from '@nestjs/common';
import type { Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { HrPermissionGuard, RequireHrPermission } from './guards/hr-permission.guard.js';
import { HrStaffService } from './services/hr-staff.service.js';
import { HrDocumentService } from './services/hr-document.service.js';
import { HrLeaveService } from './services/hr-leave.service.js';
import { HrPerformanceService } from './services/hr-performance.service.js';
import { HrCredentialService } from './services/hr-credential.service.js';
import {
  createStaffProfileSchema,
  updateStaffProfileSchema,
  createServiceRecordSchema,
  staffProfileQuerySchema,
  type CreateStaffProfileDto,
  type UpdateStaffProfileDto,
  type CreateServiceRecordDto,
} from './dto/staff-profile.dto.js';
import { uploadStaffDocumentSchema, type UploadStaffDocumentDto } from './dto/document.dto.js';
import {
  createLeaveTypeSchema,
  updateLeaveTypeSchema,
  allocateLeaveBalanceSchema,
  applyLeaveSchema,
  reviewLeaveStepSchema,
  leaveQuerySchema,
  type CreateLeaveTypeDto,
  type UpdateLeaveTypeDto,
  type AllocateLeaveBalanceDto,
  type ApplyLeaveDto,
  type ReviewLeaveStepDto,
} from './dto/leave.dto.js';
import {
  createReviewCycleSchema,
  updateReviewCycleSchema,
  assignReviewPairSchema,
  submitSelfReviewSchema,
  submitManagerReviewSchema,
  finalizeReviewSchema,
  type CreateReviewCycleDto,
  type UpdateReviewCycleDto,
  type AssignReviewPairDto,
  type SubmitSelfReviewDto,
  type SubmitManagerReviewDto,
  type FinalizeReviewDto,
} from './dto/performance.dto.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['hr', 'api/v1/hr'])
export class HrController {
  constructor(
    @Inject(HrStaffService)
    private readonly staffService: HrStaffService,
    @Inject(HrDocumentService)
    private readonly documentService: HrDocumentService,
    @Inject(HrLeaveService)
    private readonly leaveService: HrLeaveService,
    @Inject(HrPerformanceService)
    private readonly performanceService: HrPerformanceService,
    @Inject(HrCredentialService)
    private readonly credentialService: HrCredentialService,
  ) {}

  // ============================================================================
  // STAFF PROFILE ENDPOINTS
  // ============================================================================

  @Post('staff')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async createStaffProfile(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = createStaffProfileSchema.parse(body) as CreateStaffProfileDto;
    return this.staffService.createStaffProfile(principal.tenantId, validated, principal);
  }

  @Get('staff')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.read')
  async listStaffProfiles(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const validated = staffProfileQuerySchema.parse(query);
    return this.staffService.listStaffProfiles(principal.tenantId, validated, principal);
  }

  @Get('staff/me')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.read')
  async getMyStaffProfile(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.staffService.getMyStaffProfile(principal.tenantId, principal);
  }

  @Get('staff/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.read')
  async getStaffProfileById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.staffService.getStaffProfileById(principal.tenantId, id, principal);
  }

  @Patch('staff/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async updateStaffProfile(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateStaffProfileSchema.parse(body) as UpdateStaffProfileDto;
    return this.staffService.updateStaffProfile(principal.tenantId, id, validated, principal);
  }

  @Post('staff/:id/service-records')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async createServiceRecord(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = createServiceRecordSchema.parse(body) as CreateServiceRecordDto;
    return this.staffService.createServiceRecord(principal.tenantId, id, validated, principal);
  }

  @Get('staff/:id/service-records')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.read')
  async listServiceRecords(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.staffService.listServiceRecords(principal.tenantId, id, principal);
  }

  // ============================================================================
  // RESTRICTED DOCUMENTS & VIEW ACCESS LOGGING
  // ============================================================================

  @Post('staff/:id/documents')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.documents.read')
  async uploadDocument(
    @Req() req: RequestWithPrincipal,
    @Param('id') staffProfileId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = uploadStaffDocumentSchema.parse(body) as UploadStaffDocumentDto;
    return this.documentService.uploadDocument(
      principal.tenantId,
      staffProfileId,
      validated,
      principal,
    );
  }

  @Get('staff/:id/documents')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.documents.read')
  async listDocuments(@Req() req: RequestWithPrincipal, @Param('id') staffProfileId: string) {
    const principal = req.user!;
    return this.documentService.listDocuments(principal.tenantId, staffProfileId, principal);
  }

  @Post('documents/:docId/signed-url')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.documents.read')
  async generateSignedUrl(
    @Req() req: RequestWithPrincipal,
    @Param('docId') docId: string,
    @Body('accessReason') accessReason?: string,
  ) {
    const principal = req.user!;
    return this.documentService.generateSignedUrl(
      principal.tenantId,
      docId,
      principal,
      accessReason,
    );
  }

  @Get('documents/:docId/download')
  async downloadDocument(
    @Param('docId') docId: string,
    @Query('token') token: string,
    @Req() _req: RequestWithPrincipal,
    @Res() res: Response,
    @Ip() ipAddress: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    if (!token) {
      return res.status(400).json({ statusCode: 400, message: 'Signed access token required' });
    }

    const { buffer, mimeType, fileName } = await this.documentService.verifyAndRetrieveDocument(
      docId,
      token,
      ipAddress,
      userAgent,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  // ============================================================================
  // LEAVE MANAGEMENT & ATOMIC BALANCE DEDUCTION
  // ============================================================================

  @Post('leave/types')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async createLeaveType(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = createLeaveTypeSchema.parse(body) as CreateLeaveTypeDto;
    return this.leaveService.createLeaveType(principal.tenantId, validated, principal);
  }

  @Patch('leave/types/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async updateLeaveType(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateLeaveTypeSchema.parse(body) as UpdateLeaveTypeDto;
    return this.leaveService.updateLeaveType(principal.tenantId, id, validated, principal);
  }

  @Get('leave/types')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.read')
  async listLeaveTypes(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.leaveService.listLeaveTypes(principal.tenantId);
  }

  @Post('leave/balances')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async allocateLeaveBalance(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = allocateLeaveBalanceSchema.parse(body) as AllocateLeaveBalanceDto;
    return this.leaveService.allocateLeaveBalance(principal.tenantId, validated, principal);
  }

  @Get('staff/:id/leave/balances')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('leave.request')
  async getLeaveBalances(
    @Req() req: RequestWithPrincipal,
    @Param('id') staffProfileId: string,
    @Query('year') yearStr?: string,
  ) {
    const principal = req.user!;
    const year = yearStr ? parseInt(yearStr, 10) : new Date().getFullYear();
    return this.leaveService.getLeaveBalances(principal.tenantId, staffProfileId, year, principal);
  }

  @Post('leave/applications')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('leave.request')
  async applyLeave(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = applyLeaveSchema.parse(body) as ApplyLeaveDto;
    return this.leaveService.applyLeave(principal.tenantId, validated, principal);
  }

  @Get('leave/applications')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('leave.request')
  async listLeaveApplications(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const validated = leaveQuerySchema.parse(query);
    return this.leaveService.listLeaveApplications(principal.tenantId, validated, principal);
  }

  @Post('leave/applications/:id/steps/:level/review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('leave.approve')
  async reviewLeaveStep(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Param('level') levelStr: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const level = parseInt(levelStr, 10);
    const validated = reviewLeaveStepSchema.parse(body) as ReviewLeaveStepDto;
    return this.leaveService.reviewLeaveStep(principal.tenantId, id, level, validated, principal);
  }

  // ============================================================================
  // PERFORMANCE APPRAISAL & PRIVACY SCOPING
  // ============================================================================

  @Post('performance/cycles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.manage')
  async createCycle(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = createReviewCycleSchema.parse(body) as CreateReviewCycleDto;
    return this.performanceService.createCycle(principal.tenantId, validated, principal);
  }

  @Patch('performance/cycles/:cycleId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.manage')
  async updateCycle(
    @Req() req: RequestWithPrincipal,
    @Param('cycleId') cycleId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateReviewCycleSchema.parse(body) as UpdateReviewCycleDto;
    return this.performanceService.updateCycle(principal.tenantId, cycleId, validated, principal);
  }

  @Get('performance/cycles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.read')
  async listCycles(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.performanceService.listCycles(principal.tenantId);
  }

  @Post('performance/cycles/:cycleId/assign')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.manage')
  async assignReviewPair(
    @Req() req: RequestWithPrincipal,
    @Param('cycleId') cycleId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = assignReviewPairSchema.parse(body) as AssignReviewPairDto;
    return this.performanceService.assignReviewPair(
      principal.tenantId,
      cycleId,
      validated,
      principal,
    );
  }

  @Get('performance/reviews/me')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.read')
  async listMyReviews(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.performanceService.listMyReviews(principal.tenantId, principal);
  }

  @Get('performance/reviews')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.manage')
  async listAllReviews(@Req() req: RequestWithPrincipal, @Query('cycleId') cycleId?: string) {
    const principal = req.user!;
    return this.performanceService.listAllReviews(principal.tenantId, cycleId);
  }

  @Get('performance/reviews/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.read')
  async getReviewById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.performanceService.getReviewById(principal.tenantId, id, principal);
  }

  @Post('performance/reviews/:id/self-review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.read')
  async submitSelfReview(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = submitSelfReviewSchema.parse(body) as SubmitSelfReviewDto;
    return this.performanceService.submitSelfReview(principal.tenantId, id, validated, principal);
  }

  @Post('performance/reviews/:id/manager-review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.read')
  async submitManagerReview(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = submitManagerReviewSchema.parse(body) as SubmitManagerReviewDto;
    return this.performanceService.submitManagerReview(
      principal.tenantId,
      id,
      validated,
      principal,
    );
  }

  @Post('performance/reviews/:id/finalize')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('performance.manage')
  async finalizeReview(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = finalizeReviewSchema.parse(body) as FinalizeReviewDto;
    return this.performanceService.finalizeReview(principal.tenantId, id, validated, principal);
  }

  // ============================================================================
  // CREDENTIALS & ID CARDS
  // ============================================================================

  @Post('staff/:id/id-card')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async generateStaffIdCard(
    @Req() req: RequestWithPrincipal,
    @Param('id') staffProfileId: string,
    @Body('validityMonths') validityMonths?: number,
  ) {
    const principal = req.user!;
    return this.credentialService.generateStaffIdCard(
      principal.tenantId,
      staffProfileId,
      validityMonths ?? 12,
      principal,
    );
  }

  @Post('staff/:id/experience-certificate')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, HrPermissionGuard)
  @RequireHrPermission('hr.manage')
  async generateExperienceCertificate(
    @Req() req: RequestWithPrincipal,
    @Param('id') staffProfileId: string,
  ) {
    const principal = req.user!;
    return this.credentialService.generateExperienceCertificate(
      principal.tenantId,
      staffProfileId,
      principal,
    );
  }
}
