import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { PlatformCorsGuard } from '../../platform/guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../../platform/guards/super-admin.guard.js';
import { approveGoLiveSchema } from '../dto/checklist.dto.js';
import {
  executeVerifiedDeletionSchema,
  initiateOffboardingSchema,
  requestExportSchema,
} from '../dto/offboarding.dto.js';
import { provisionTenantSchema } from '../dto/provision-tenant.dto.js';
import {
  PlatformProvisionGuard,
  RequirePlatformOnboardingPermission,
} from '../guards/platform-provision.guard.js';
import { ONBOARDING_PERMISSIONS } from '../onboarding.constants.js';
import { DemoTenantService } from '../services/demo-tenant.service.js';
import { OnboardingWizardService } from '../services/onboarding-wizard.service.js';
import { TenantOffboardingService } from '../services/tenant-offboarding.service.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller('platform/onboarding')
@UseGuards(PlatformCorsGuard, SuperAdminGuard, PlatformProvisionGuard)
export class PlatformOnboardingController {
  constructor(
    private readonly wizardService: OnboardingWizardService,
    private readonly demoService: DemoTenantService,
    private readonly offboardingService: TenantOffboardingService,
  ) {}

  @Get('tenants')
  async listOnboardingTenants(@Req() req: RequestWithPrincipal, @Query('limit') limit?: string) {
    return this.wizardService.listPlatformOnboardingChecklists(
      req.user!.userId,
      limit ? Number(limit) : undefined,
    );
  }

  @Get('demos')
  async listDemoTenants(@Req() req: RequestWithPrincipal, @Query('limit') limit?: string) {
    return this.demoService.listDemoTenants(req.user!.userId, limit ? Number(limit) : undefined);
  }

  @Post('tenants/provision')
  @RequirePlatformOnboardingPermission(ONBOARDING_PERMISSIONS.PROVISION)
  async provisionTenant(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = provisionTenantSchema.parse(body);
    return this.wizardService.provisionTenant(req.user!.userId, validated);
  }

  @Get('tenants/:tenantId/checklist')
  async getTenantChecklist(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.wizardService.getChecklist(tenantId);
  }

  @Post('tenants/:tenantId/go-live/approve')
  @RequirePlatformOnboardingPermission(ONBOARDING_PERMISSIONS.PROVISION)
  async approveGoLive(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = approveGoLiveSchema.parse(body);
    return this.wizardService.approveGoLive(tenantId, req.user!.userId, validated);
  }

  @Post('tenants/:tenantId/demo/reset')
  @RequirePlatformOnboardingPermission(ONBOARDING_PERMISSIONS.PROVISION)
  async resetDemoTenant(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.demoService.resetDemoTenant(tenantId, req.user!.userId);
  }

  @Post('tenants/:tenantId/export')
  @RequirePlatformOnboardingPermission(ONBOARDING_PERMISSIONS.EXPORT)
  async exportTenant(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = requestExportSchema.parse({
      ...(typeof body === 'object' && body !== null ? body : {}),
      tenantId,
    });
    return this.offboardingService.exportTenantData(req.user!.userId, validated);
  }

  @Post('tenants/:tenantId/offboard/initiate')
  @RequirePlatformOnboardingPermission(ONBOARDING_PERMISSIONS.OFFBOARD)
  async initiateOffboard(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = initiateOffboardingSchema.parse({
      ...(typeof body === 'object' && body !== null ? body : {}),
      tenantId,
    });
    return this.offboardingService.initiateOffboarding(req.user!.userId, validated);
  }

  @Post('tenants/:tenantId/offboard/delete')
  @RequirePlatformOnboardingPermission(ONBOARDING_PERMISSIONS.OFFBOARD)
  async executeDelete(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = executeVerifiedDeletionSchema.parse({
      ...(typeof body === 'object' && body !== null ? body : {}),
      tenantId,
    });
    return this.offboardingService.executeVerifiedDeletion(req.user!.userId, validated);
  }
}
