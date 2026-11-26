import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Ip,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { RecruitmentJobService } from './services/recruitment-job.service.js';
import { RecruitmentApplicantService } from './services/recruitment-applicant.service.js';
import { submitJobApplicationSchema, type SubmitJobApplicationDto } from './dto/applicant.dto.js';

@Controller(['public/recruitment', 'api/v1/public/recruitment'])
export class RecruitmentPublicController {
  constructor(
    @Inject(RecruitmentJobService)
    private readonly jobService: RecruitmentJobService,
    @Inject(RecruitmentApplicantService)
    private readonly applicantService: RecruitmentApplicantService,
  ) {}

  @Get('jobs')
  async listPublicJobs(@Headers('x-tenant-id') tenantId?: string, @Req() req?: Request) {
    const resolvedTenantId = tenantId || (req?.query?.['tenantId'] as string);
    if (!resolvedTenantId) {
      throw new BadRequestException('Tenant header x-tenant-id is required');
    }
    return this.jobService.listPublicJobPosts(resolvedTenantId);
  }

  @Get('jobs/:id')
  async getPublicJob(
    @Param('id') id: string,
    @Headers('x-tenant-id') tenantId?: string,
    @Req() req?: Request,
  ) {
    const resolvedTenantId = tenantId || (req?.query?.['tenantId'] as string);
    if (!resolvedTenantId) {
      throw new BadRequestException('Tenant header x-tenant-id is required');
    }
    const job = await this.jobService.getJobPostById(resolvedTenantId, id);
    if (!job.isPublic || job.status !== 'PUBLISHED') {
      throw new BadRequestException('This job post is no longer open');
    }
    return job;
  }

  @Post('apply')
  async submitApplication(
    @Body() body: unknown,
    @Ip() clientIp: string,
    @Headers('x-tenant-id') tenantId?: string,
    @Req() req?: Request,
  ) {
    const resolvedTenantId = tenantId || (req?.query?.['tenantId'] as string);
    if (!resolvedTenantId) {
      throw new BadRequestException('Tenant header x-tenant-id is required');
    }

    const validated = submitJobApplicationSchema.parse(body) as SubmitJobApplicationDto;
    return this.applicantService.submitApplication(resolvedTenantId, validated, clientIp);
  }
}
