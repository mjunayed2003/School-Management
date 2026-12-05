import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RequiresFeature } from '../../core/feature-flags/requires-feature.decorator.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { KgPermissionGuard, RequireKgPermission } from './guards/kg-permission.guard.js';
import { KgDiaryService } from './services/kg-diary.service.js';
import { KgMilestoneService } from './services/kg-milestone.service.js';
import { KgMediaService } from './services/kg-media.service.js';
import { KgPickupService } from './services/kg-pickup.service.js';
import {
  CreateAuthorizedPickupDto,
  CreateClassAlbumDto,
  CreateDiaryEntryDto,
  GeneratePickupOtpDto,
  RecordMediaConsentDto,
  RecordStudentMilestonesDto,
  RevokeMediaConsentDto,
  SaveAssessmentDomainDto,
  SaveAssessmentSkillDto,
  SaveDiaryTemplateDto,
  UpdateAuthorizedPickupDto,
  UpdateDiaryEntryDto,
  UploadMediaItemDto,
  VerifyPickupDto,
} from './dto/kg.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['kg', 'api/v1/kg'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, KgPermissionGuard)
@RequiresFeature('kg')
export class KgController {
  constructor(
    private readonly diaryService: KgDiaryService,
    private readonly milestoneService: KgMilestoneService,
    private readonly mediaService: KgMediaService,
    private readonly pickupService: KgPickupService,
  ) {}

  // ==========================================================================
  // 1. DAILY DIARY ENDPOINTS
  // ==========================================================================

  @Post('diary')
  @RequireKgPermission('kg.diary.write')
  async createDiaryEntry(@Req() req: RequestWithPrincipal, @Body() dto: CreateDiaryEntryDto) {
    const principal = req.user!;
    return this.diaryService.createDiaryEntry(principal.tenantId, dto, principal);
  }

  @Put('diary/:id')
  @RequireKgPermission('kg.diary.write')
  async updateDiaryEntry(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateDiaryEntryDto,
  ) {
    const principal = req.user!;
    return this.diaryService.updateDiaryEntry(principal.tenantId, id, dto, principal);
  }

  @Get('diary')
  @RequireKgPermission('kg.diary.read')
  async listDiaryEntries(
    @Req() req: RequestWithPrincipal,
    @Query('sectionId') sectionId?: string,
    @Query('studentId') studentId?: string,
    @Query('entryDate') entryDate?: string,
  ) {
    const principal = req.user!;
    const filter: { sectionId?: string; studentId?: string; entryDate?: string } = {};
    if (sectionId) filter.sectionId = sectionId;
    if (studentId) filter.studentId = studentId;
    if (entryDate) filter.entryDate = entryDate;

    return this.diaryService.listDiaryEntries(principal.tenantId, filter, principal);
  }

  @Post('diary/templates')
  @RequireKgPermission('kg.diary.write')
  async saveDiaryTemplate(@Req() req: RequestWithPrincipal, @Body() dto: SaveDiaryTemplateDto) {
    const principal = req.user!;
    return this.diaryService.saveTemplate(principal.tenantId, dto, principal);
  }

  // ==========================================================================
  // 2. MILESTONE ASSESSMENT ENDPOINTS
  // ==========================================================================

  @Get('milestones/domains')
  @RequireKgPermission('kg.assess')
  async listDomainsWithSkills(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.milestoneService.listDomainsWithSkills(principal.tenantId);
  }

  @Post('milestones/domains')
  @RequireKgPermission('kg.assess')
  async saveAssessmentDomain(
    @Req() req: RequestWithPrincipal,
    @Body() dto: SaveAssessmentDomainDto,
  ) {
    const principal = req.user!;
    return this.milestoneService.saveDomain(principal.tenantId, dto, principal);
  }

  @Post('milestones/skills')
  @RequireKgPermission('kg.assess')
  async saveAssessmentSkill(@Req() req: RequestWithPrincipal, @Body() dto: SaveAssessmentSkillDto) {
    const principal = req.user!;
    return this.milestoneService.saveSkill(principal.tenantId, dto, principal);
  }

  @Post('milestones/evaluations')
  @RequireKgPermission('kg.assess')
  async recordStudentMilestones(
    @Req() req: RequestWithPrincipal,
    @Body() dto: RecordStudentMilestonesDto,
  ) {
    const principal = req.user!;
    return this.milestoneService.recordStudentMilestones(principal.tenantId, dto, principal);
  }

  @Get('milestones/students/:studentId')
  @RequireKgPermission('kg.assess')
  async getStudentMilestones(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
    @Query('academicYearId') academicYearId?: string,
    @Query('termName') termName?: string,
  ) {
    const principal = req.user!;
    return this.milestoneService.getStudentMilestones(
      principal.tenantId,
      studentId,
      academicYearId,
      termName,
      principal,
    );
  }

  @Get('milestones/students/:studentId/report-pdf')
  @RequireKgPermission('kg.assess')
  async downloadMilestoneProgressReportPdf(
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
    @Param('studentId') studentId: string,
    @Query('termName') termName: string = 'Term 1',
  ) {
    const principal = req.user!;
    const pdfBuffer = await this.milestoneService.generateMilestoneProgressReportPdf(
      principal.tenantId,
      studentId,
      termName,
      principal,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="kg-progress-report-${studentId}.pdf"`,
    );
    res.send(pdfBuffer);
  }

  // ==========================================================================
  // 3. PHOTO SHARING & CONSENT ENDPOINTS
  // ==========================================================================

  @Post('media/consent')
  @RequireKgPermission('kg.media.read')
  async recordMediaConsent(@Req() req: RequestWithPrincipal, @Body() dto: RecordMediaConsentDto) {
    const principal = req.user!;
    return this.mediaService.recordMediaConsent(principal.tenantId, dto, principal);
  }

  @Post('media/consent/revoke')
  @RequireKgPermission('kg.media.read')
  async revokeMediaConsent(@Req() req: RequestWithPrincipal, @Body() dto: RevokeMediaConsentDto) {
    const principal = req.user!;
    return this.mediaService.revokeMediaConsent(principal.tenantId, dto, principal);
  }

  @Post('media/albums')
  @RequireKgPermission('kg.media.upload')
  async createAlbum(@Req() req: RequestWithPrincipal, @Body() dto: CreateClassAlbumDto) {
    const principal = req.user!;
    return this.mediaService.createAlbum(principal.tenantId, dto, principal);
  }

  @Post('media/upload')
  @RequireKgPermission('kg.media.upload')
  async uploadMediaItem(@Req() req: RequestWithPrincipal, @Body() dto: UploadMediaItemDto) {
    const principal = req.user!;
    return this.mediaService.uploadMediaItem(principal.tenantId, dto, principal);
  }

  @Get('media/students/:studentId')
  @RequireKgPermission('kg.media.read')
  async listMediaForGuardian(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    const options: { ipAddress?: string; userAgent?: string } = {};
    if (ip) options.ipAddress = ip;
    if (ua) options.userAgent = ua;

    return this.mediaService.listMediaForGuardian(
      principal.tenantId,
      studentId,
      principal,
      options,
    );
  }

  @Get('media/:id/stream')
  @RequireKgPermission('kg.media.read')
  async streamMediaFile(
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
    @Param('id') mediaItemId: string,
    @Query('exp') expiresAt: string,
    @Query('sig') signature: string,
  ) {
    const principal = req.user!;
    const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress;
    const ua = req.headers['user-agent'];
    const options: { ipAddress?: string; userAgent?: string } = {};
    if (ip) options.ipAddress = ip;
    if (ua) options.userAgent = ua;

    const { buffer, mimeType } = await this.mediaService.streamMediaFile(
      principal.tenantId,
      mediaItemId,
      expiresAt,
      signature,
      principal,
      options,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.send(buffer);
  }

  @Delete('media/:id')
  @RequireKgPermission('kg.media.upload')
  async deleteMediaItem(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    await this.mediaService.deleteMediaItem(principal.tenantId, id, principal);
    return { success: true, message: 'Media item and derivatives deleted successfully' };
  }

  // ==========================================================================
  // 4. PICKUP AUTHORIZATION ENDPOINTS
  // ==========================================================================

  @Post('pickup/authorized')
  @RequireKgPermission('kg.pickup.manage')
  async createAuthorizedPickup(
    @Req() req: RequestWithPrincipal,
    @Body() dto: CreateAuthorizedPickupDto,
  ) {
    const principal = req.user!;
    return this.pickupService.createAuthorizedPickup(principal.tenantId, dto, principal);
  }

  @Put('pickup/authorized/:id')
  @RequireKgPermission('kg.pickup.manage')
  async updateAuthorizedPickup(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateAuthorizedPickupDto,
  ) {
    const principal = req.user!;
    return this.pickupService.updateAuthorizedPickup(principal.tenantId, id, dto, principal);
  }

  @Get('pickup/authorized/students/:studentId')
  @RequireKgPermission('kg.pickup.manage')
  async listAuthorizedPickups(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    return this.pickupService.listAuthorizedPickups(principal.tenantId, studentId, principal);
  }

  @Post('pickup/otp')
  @RequireKgPermission('kg.pickup.manage')
  async generatePickupOtpToken(
    @Req() req: RequestWithPrincipal,
    @Body() dto: GeneratePickupOtpDto,
  ) {
    const principal = req.user!;
    return this.pickupService.generatePickupOtpToken(principal.tenantId, dto, principal);
  }

  @Post('pickup/verify')
  @HttpCode(HttpStatus.OK)
  @RequireKgPermission('kg.pickup.verify')
  async verifyPickup(@Req() req: RequestWithPrincipal, @Body() dto: VerifyPickupDto) {
    const principal = req.user!;
    return this.pickupService.verifyPickup(principal.tenantId, dto, principal);
  }

  @Get('pickup/logs/students/:studentId')
  @RequireKgPermission('kg.pickup.verify')
  async listPickupLogs(@Req() req: RequestWithPrincipal, @Param('studentId') studentId: string) {
    const principal = req.user!;
    return this.pickupService.listPickupLogs(principal.tenantId, studentId, principal);
  }
}
