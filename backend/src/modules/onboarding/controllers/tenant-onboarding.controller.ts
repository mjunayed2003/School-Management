import { Body, Controller, Get, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  applyAcademicTemplateSchema,
  sendTestNotificationSchema,
  submitGoLiveReviewSchema,
  updateStepSchema,
} from '../dto/checklist.dto.js';
import {
  commitMigrationSchema,
  downloadTemplateQuerySchema,
  dryRunMigrationSchema,
  rollbackMigrationSchema,
} from '../dto/legacy-migration.dto.js';
import { OnboardingPermissionGuard } from '../guards/onboarding-permission.guard.js';
import { LegacyMigrationService } from '../services/legacy-migration.service.js';
import { OnboardingWizardService } from '../services/onboarding-wizard.service.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['onboarding', 'api/v1/onboarding'])
@UseGuards(JwtAuthGuard, OnboardingPermissionGuard)
export class TenantOnboardingController {
  constructor(
    private readonly wizardService: OnboardingWizardService,
    private readonly migrationService: LegacyMigrationService,
  ) {}

  @Get('checklist')
  async getChecklist(@Req() req: RequestWithPrincipal) {
    return this.wizardService.getChecklist(req.user!.tenantId);
  }

  @Put('step')
  async updateStep(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = updateStepSchema.parse(body);
    return this.wizardService.updateStep(req.user!.tenantId, req.user!.userId, validated);
  }

  @Get('template/preview')
  previewTemplate(@Query('type') type: string) {
    return this.wizardService.previewTemplate(type || 'SCHOOL');
  }

  @Post('template/apply')
  async applyTemplate(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = applyAcademicTemplateSchema.parse(body);
    return this.wizardService.applyTemplate(
      req.user!.tenantId,
      req.user!.userId,
      validated.institutionType,
    );
  }

  @Post('test-notification')
  async sendTestNotification(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = sendTestNotificationSchema.parse(body);
    return this.wizardService.sendTestNotification(req.user!.tenantId, req.user!.userId, validated);
  }

  @Post('go-live/submit')
  async submitGoLive(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = submitGoLiveReviewSchema.parse(body);
    return this.wizardService.submitGoLiveReview(req.user!.tenantId, req.user!.userId, validated);
  }

  @Get('migration/template')
  getMigrationTemplate(@Query() query: unknown) {
    const validated = downloadTemplateQuerySchema.parse(query);
    return this.migrationService.getTemplate(validated.entityType, validated.lang);
  }

  @Post('migration/dry-run')
  async dryRunMigration(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = dryRunMigrationSchema.parse(body);
    return this.migrationService.validateAndDryRun(req.user!.tenantId, req.user!.userId, validated);
  }

  @Post('migration/commit')
  async commitMigration(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = commitMigrationSchema.parse(body);
    return this.migrationService.commitBatch(req.user!.tenantId, req.user!.userId, validated);
  }

  @Post('migration/rollback')
  async rollbackMigration(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = rollbackMigrationSchema.parse(body);
    return this.migrationService.rollbackBatch(req.user!.tenantId, req.user!.userId, validated);
  }
}
