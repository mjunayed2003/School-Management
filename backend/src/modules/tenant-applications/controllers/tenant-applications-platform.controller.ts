import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit } from '../../../core/security/rate-limiter.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { PlatformCorsGuard } from '../../platform/guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../../platform/guards/super-admin.guard.js';
import {
  addApplicationNoteSchema,
  addToBlocklistSchema,
  bulkMarkSpamSchema,
  listApplicationsQuerySchema,
  updateApplicationStatusSchema,
} from '../dto/platform-application.dto.js';
import { ApplicationPermissionsGuard } from '../guards/application-permissions.guard.js';
import { TenantApplicationsRetentionService } from '../services/tenant-applications-retention.service.js';
import { TenantApplicationsService } from '../services/tenant-applications.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['platform/applications', 'api/v1/platform/applications'])
@UseGuards(PlatformCorsGuard, SuperAdminGuard, ApplicationPermissionsGuard)
export class TenantApplicationsPlatformController {
  constructor(
    @Inject(TenantApplicationsService)
    private readonly service: TenantApplicationsService,
    @Inject(TenantApplicationsRetentionService)
    private readonly retentionService: TenantApplicationsRetentionService,
  ) {}

  /**
   * List prospective institution applications (paginated, filtered).
   */
  @Get()
  @RateLimit({ max: 60, ttlMs: 60000 })
  async listApplications(@Req() req: RequestWithPrincipal, @Query() rawQuery: unknown) {
    const parseResult = listApplicationsQuerySchema.safeParse(rawQuery);
    if (!parseResult.success) {
      throw new BadRequestException('Invalid query parameters');
    }
    const actorId = req.user!.userId;
    return this.service.listApplications(actorId, parseResult.data);
  }

  /**
   * View details of a single prospective application (decrypts contact PII).
   */
  @Get(':id')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async getApplicationById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const actorId = req.user!.userId;
    return this.service.getApplicationById(actorId, id);
  }

  /**
   * Add internal operator note to an application.
   */
  @Post(':id/notes')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async addNote(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() rawBody: unknown,
  ) {
    const parseResult = addApplicationNoteSchema.safeParse(rawBody);
    if (!parseResult.success) {
      throw new BadRequestException('Invalid note content');
    }
    const actorId = req.user!.userId;
    const authorName = req.user!.role ?? 'Super Admin';
    return this.service.addNote(actorId, authorName, id, parseResult.data);
  }

  /**
   * Update application status (approve, reject, mark spam, contacted).
   * Approving triggers onboarding provisioning in TRIAL state.
   */
  @Patch(':id/status')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateStatus(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() rawBody: unknown,
  ) {
    const parseResult = updateApplicationStatusSchema.safeParse(rawBody);
    if (!parseResult.success) {
      const issueMessages = parseResult.error.issues.map((iss) => iss.message).join('; ');
      throw new BadRequestException(`Invalid status update: ${issueMessages}`);
    }
    const actorId = req.user!.userId;
    return this.service.updateStatus(actorId, id, parseResult.data);
  }

  /**
   * Bulk mark multiple applications as spam.
   */
  @Post('bulk-spam')
  @RateLimit({ max: 20, ttlMs: 60000 })
  async bulkMarkSpam(@Req() req: RequestWithPrincipal, @Body() rawBody: unknown) {
    const parseResult = bulkMarkSpamSchema.safeParse(rawBody);
    if (!parseResult.success) {
      throw new BadRequestException('Invalid bulk spam request payload');
    }
    const actorId = req.user!.userId;
    return this.service.bulkMarkSpam(actorId, parseResult.data);
  }

  /**
   * List application blocklist entries.
   */
  @Get('blocklist/entries')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async listBlocklist(
    @Req() req: RequestWithPrincipal,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const actorId = req.user!.userId;
    return this.service.listBlocklist(actorId, page ? Number(page) : 1, limit ? Number(limit) : 20);
  }

  /**
   * Add email/phone/IP to the blocklist.
   */
  @Post('blocklist/entries')
  @RateLimit({ max: 20, ttlMs: 60000 })
  async addToBlocklist(@Req() req: RequestWithPrincipal, @Body() rawBody: unknown) {
    const parseResult = addToBlocklistSchema.safeParse(rawBody);
    if (!parseResult.success) {
      throw new BadRequestException('Invalid blocklist payload');
    }
    const actorId = req.user!.userId;
    return this.service.addToBlocklist(actorId, parseResult.data);
  }

  /**
   * Remove an entry from the blocklist.
   */
  @Delete('blocklist/entries/:id')
  @RateLimit({ max: 20, ttlMs: 60000 })
  async removeFromBlocklist(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const actorId = req.user!.userId;
    return this.service.removeFromBlocklist(actorId, id);
  }

  /**
   * Manually trigger data retention anonymization for rejected/spam applications.
   */
  @Post('retention/anonymize')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 5, ttlMs: 60000 })
  async runRetention(@Query('days') days?: string) {
    const retentionDays = days ? Number(days) : undefined;
    return this.retentionService.anonymizeExpiredApplications(retentionDays);
  }
}
