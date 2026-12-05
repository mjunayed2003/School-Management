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
} from '@nestjs/common';
import type { Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  RecruitmentPermissionGuard,
  RequireRecruitmentPermission,
} from './guards/recruitment-permission.guard.js';
import { RecruitmentJobService } from './services/recruitment-job.service.js';
import { RecruitmentApplicantService } from './services/recruitment-applicant.service.js';
import { RecruitmentOfferService } from './services/recruitment-offer.service.js';
import { RecruitmentHireService } from './services/recruitment-hire.service.js';
import { RecruitmentRetentionService } from './services/recruitment-retention.service.js';
import {
  createJobPostSchema,
  updateJobPostSchema,
  jobPostQuerySchema,
  type CreateJobPostDto,
  type UpdateJobPostDto,
} from './dto/job-post.dto.js';
import {
  updateApplicantStageSchema,
  addInterviewNoteSchema,
  applicantQuerySchema,
  type UpdateApplicantStageDto,
  type AddInterviewNoteDto,
} from './dto/applicant.dto.js';
import {
  createOfferLetterSchema,
  respondOfferLetterSchema,
  type CreateOfferLetterDto,
  type RespondOfferLetterDto,
} from './dto/offer-letter.dto.js';
import {
  convertHireSchema,
  updateRecruitmentConfigSchema,
  type ConvertHireDto,
  type UpdateRecruitmentConfigDto,
} from './dto/recruitment-config.dto.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['recruitment', 'api/v1/recruitment'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, RecruitmentPermissionGuard)
export class RecruitmentController {
  constructor(
    @Inject(RecruitmentJobService)
    private readonly jobService: RecruitmentJobService,
    @Inject(RecruitmentApplicantService)
    private readonly applicantService: RecruitmentApplicantService,
    @Inject(RecruitmentOfferService)
    private readonly offerService: RecruitmentOfferService,
    @Inject(RecruitmentHireService)
    private readonly hireService: RecruitmentHireService,
    @Inject(RecruitmentRetentionService)
    private readonly retentionService: RecruitmentRetentionService,
  ) {}

  // ============================================================================
  // JOB POSTS MANAGEMENT
  // ============================================================================

  @Post('jobs')
  @RequireRecruitmentPermission('recruitment.manage')
  async createJobPost(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = createJobPostSchema.parse(body) as CreateJobPostDto;
    return this.jobService.createJobPost(principal.tenantId, validated, principal);
  }

  @Get('jobs')
  @RequireRecruitmentPermission('recruitment.read')
  async listJobPosts(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const validated = jobPostQuerySchema.parse(query);
    return this.jobService.listJobPosts(principal.tenantId, validated);
  }

  @Get('jobs/:id')
  @RequireRecruitmentPermission('recruitment.read')
  async getJobPostById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.jobService.getJobPostById(principal.tenantId, id);
  }

  @Patch('jobs/:id')
  @RequireRecruitmentPermission('recruitment.manage')
  async updateJobPost(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateJobPostSchema.parse(body) as UpdateJobPostDto;
    return this.jobService.updateJobPost(principal.tenantId, id, validated, principal);
  }

  @Post('jobs/:id/publish')
  @RequireRecruitmentPermission('recruitment.manage')
  async publishJobPost(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.jobService.publishJobPost(principal.tenantId, id, principal);
  }

  @Post('jobs/:id/close')
  @RequireRecruitmentPermission('recruitment.manage')
  async closeJobPost(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.jobService.closeJobPost(principal.tenantId, id, principal);
  }

  // ============================================================================
  // APPLICANTS & PIPELINE
  // ============================================================================

  @Get('applicants')
  @RequireRecruitmentPermission('recruitment.read')
  async listApplicants(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const validated = applicantQuerySchema.parse(query);
    return this.applicantService.listApplicants(principal.tenantId, validated);
  }

  @Get('applicants/:id')
  @RequireRecruitmentPermission('recruitment.read')
  async getApplicantById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.applicantService.getApplicantById(principal.tenantId, id);
  }

  @Patch('applicants/:id/stage')
  @RequireRecruitmentPermission('recruitment.manage')
  async updateApplicantStage(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateApplicantStageSchema.parse(body) as UpdateApplicantStageDto;
    return this.applicantService.updateApplicantStage(principal.tenantId, id, validated, principal);
  }

  @Get('applicants/:id/cv')
  @RequireRecruitmentPermission('recruitment.read')
  async downloadCv(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const { buffer, mimeType, fileName } = await this.applicantService.retrieveCv(
      principal.tenantId,
      id,
      principal,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.send(buffer);
  }

  // ============================================================================
  // CONFIDENTIAL INTERVIEW NOTES
  // ============================================================================

  @Post('applicants/:id/interview-notes')
  @RequireRecruitmentPermission('recruitment.read')
  async addInterviewNote(
    @Req() req: RequestWithPrincipal,
    @Param('id') applicantId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = addInterviewNoteSchema.parse(body) as AddInterviewNoteDto;
    return this.applicantService.addInterviewNote(
      principal.tenantId,
      applicantId,
      validated,
      principal,
    );
  }

  @Get('applicants/:id/interview-notes')
  @RequireRecruitmentPermission('recruitment.read')
  async listInterviewNotes(@Req() req: RequestWithPrincipal, @Param('id') applicantId: string) {
    const principal = req.user!;
    return this.applicantService.listInterviewNotes(principal.tenantId, applicantId, principal);
  }

  // ============================================================================
  // OFFER LETTERS
  // ============================================================================

  @Post('offers')
  @RequireRecruitmentPermission('recruitment.manage')
  async createOfferLetter(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = createOfferLetterSchema.parse(body) as CreateOfferLetterDto;
    return this.offerService.createOfferLetter(principal.tenantId, validated, principal);
  }

  @Post('offers/:id/respond')
  @RequireRecruitmentPermission('recruitment.manage')
  async respondOfferLetter(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = respondOfferLetterSchema.parse(body) as RespondOfferLetterDto;
    return this.offerService.respondOfferLetter(principal.tenantId, id, validated, principal);
  }

  @Get('applicants/:id/offer')
  @RequireRecruitmentPermission('recruitment.read')
  async getOfferLetter(@Req() req: RequestWithPrincipal, @Param('id') applicantId: string) {
    const principal = req.user!;
    return this.offerService.getOfferLetterByApplicantId(principal.tenantId, applicantId);
  }

  // ============================================================================
  // ATOMIC HIRE CONVERSION & RETENTION
  // ============================================================================

  @Post('applicants/:id/convert-hire')
  @RequireRecruitmentPermission('recruitment.manage')
  async convertHire(
    @Req() req: RequestWithPrincipal,
    @Param('id') applicantId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = convertHireSchema.parse(body) as ConvertHireDto;
    return this.hireService.convertApplicantToHire(
      principal.tenantId,
      applicantId,
      validated,
      principal,
    );
  }

  @Get('config')
  @RequireRecruitmentPermission('recruitment.read')
  async getConfig(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.retentionService.getConfig(principal.tenantId);
  }

  @Patch('config')
  @RequireRecruitmentPermission('recruitment.manage')
  async updateConfig(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = updateRecruitmentConfigSchema.parse(body) as UpdateRecruitmentConfigDto;
    return this.retentionService.updateConfig(principal.tenantId, validated);
  }

  @Post('retention/anonymize-expired')
  @RequireRecruitmentPermission('recruitment.manage')
  async anonymizeExpired(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.retentionService.anonymizeExpiredApplicants(principal.tenantId);
  }
}
