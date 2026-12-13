import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  applyAcademicTemplateSchema,
  previewTemplateQuerySchema,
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

function parseOrBadRequest<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      message: result.error.issues[0]?.message || 'Validation failed',
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

@Controller(['onboarding', 'api/v1/onboarding'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, OnboardingPermissionGuard)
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
    const validated = parseOrBadRequest(updateStepSchema, body);
    return this.wizardService.updateStep(req.user!.tenantId, req.user!.userId, validated);
  }

  @Get('template/preview')
  previewTemplate(@Query() rawQuery: Record<string, unknown>) {
    const query = parseOrBadRequest(previewTemplateQuerySchema, rawQuery);
    return this.wizardService.previewTemplate(query.type);
  }

  @Post('template/apply')
  async applyTemplate(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(applyAcademicTemplateSchema, body);
    return this.wizardService.applyTemplate(
      req.user!.tenantId,
      req.user!.userId,
      validated.institutionType,
    );
  }

  @Post('test-notification')
  async sendTestNotification(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(sendTestNotificationSchema, body);
    return this.wizardService.sendTestNotification(req.user!.tenantId, req.user!.userId, validated);
  }

  @Post('go-live/submit')
  async submitGoLive(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(submitGoLiveReviewSchema, body);
    return this.wizardService.submitGoLiveReview(req.user!.tenantId, req.user!.userId, validated);
  }

  @Get('migration/template')
  getMigrationTemplate(@Query() query: unknown) {
    const validated = parseOrBadRequest(downloadTemplateQuerySchema, query);
    return this.migrationService.getTemplate(validated.entityType, validated.lang);
  }

  @Post('migration/dry-run')
  async dryRunMigration(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(dryRunMigrationSchema, body);
    return this.migrationService.validateAndDryRun(req.user!.tenantId, req.user!.userId, validated);
  }

  @Post('migration/commit')
  async commitMigration(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(commitMigrationSchema, body);
    return this.migrationService.commitBatch(req.user!.tenantId, req.user!.userId, validated);
  }

  @Post('migration/rollback')
  async rollbackMigration(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(rollbackMigrationSchema, body);
    return this.migrationService.rollbackBatch(req.user!.tenantId, req.user!.userId, validated);
  }
}
