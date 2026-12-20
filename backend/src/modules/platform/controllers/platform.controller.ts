import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit } from '../../../core/security/rate-limiter.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import {
  type CreateTenantDto,
  createTenantSchema,
  type ImpersonateDto,
  impersonateSchema,
  type SetFeatureFlagsDto,
  setFeatureFlagsSchema,
  type TenantActionReasonDto,
  tenantActionReasonSchema,
  type UpdateTenantPlanAndTypeDto,
  updateTenantPlanAndTypeSchema,
  reviewPlanRequestSchema,
} from '../dto/platform.dto.js';
import { PlatformCorsGuard } from '../guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../guards/super-admin.guard.js';
import { PlatformService } from '../services/platform.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('platform')
@UseGuards(PlatformCorsGuard, SuperAdminGuard)
export class PlatformController {
  constructor(@Inject(PlatformService) private readonly platformService: PlatformService) {}

  @Get('tenants')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async listTenants(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('institutionType') institutionType?: string,
    @Query('search') search?: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.listTenants(actorId, ipAddress, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      status,
      institutionType,
      search,
    });
  }

  @Post('tenants')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.CREATED)
  async createTenant(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Body() body: CreateTenantDto,
  ) {
    const actorId = req.user!.userId;
    const validated = createTenantSchema.parse(body);
    return this.platformService.createTenant(actorId, ipAddress, validated);
  }

  @Get('tenants/:id')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async getTenantDetails(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') tenantId: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.getTenantDetails(actorId, ipAddress, tenantId);
  }

  @Post('tenants/:id/suspend')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async suspendTenant(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') tenantId: string,
    @Body() body: TenantActionReasonDto,
  ) {
    const actorId = req.user!.userId;
    const validated = tenantActionReasonSchema.parse(body);
    return this.platformService.suspendTenant(actorId, ipAddress, tenantId, validated.reason);
  }

  @Post('tenants/:id/reactivate')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async reactivateTenant(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') tenantId: string,
    @Body() body: TenantActionReasonDto,
  ) {
    const actorId = req.user!.userId;
    const validated = tenantActionReasonSchema.parse(body);
    return this.platformService.reactivateTenant(actorId, ipAddress, tenantId, validated.reason);
  }

  @Patch('tenants/:id/plan-and-type')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async updatePlanAndType(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') tenantId: string,
    @Body() body: UpdateTenantPlanAndTypeDto,
  ) {
    const actorId = req.user!.userId;
    const validated = updateTenantPlanAndTypeSchema.parse(body);
    return this.platformService.updatePlanAndType(actorId, ipAddress, tenantId, validated);
  }

  @Get('tenants/:id/features')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async getTenantFeatureFlags(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') tenantId: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.getTenantFeatureFlags(actorId, ipAddress, tenantId);
  }

  @Put('tenants/:id/features')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async updateTenantFeatureFlags(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') tenantId: string,
    @Body() body: SetFeatureFlagsDto,
  ) {
    const actorId = req.user!.userId;
    const validated = setFeatureFlagsSchema.parse(body);
    return this.platformService.updateTenantFeatureFlags(actorId, ipAddress, tenantId, validated);
  }

  @Get('stats')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async getPlatformStats(@Req() req: RequestWithPrincipal, @Ip() ipAddress: string) {
    const actorId = req.user!.userId;
    return this.platformService.getPlatformStats(actorId, ipAddress);
  }

  @Get('usage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async getPlatformUsage(
    @Req() req: RequestWithPrincipal,
    @Query('period') period?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.getPlatformUsage(actorId, {
      period,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('impersonate')
  @RateLimit({ max: 10, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async impersonateUser(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Body() body: ImpersonateDto,
  ) {
    const actorId = req.user!.userId;
    const validated = impersonateSchema.parse(body);
    return this.platformService.impersonateUser(actorId, ipAddress, validated);
  }

  @Post('impersonate/:id/revoke')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async revokeImpersonation(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') impersonationSessionId: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.revokeImpersonation(actorId, ipAddress, impersonationSessionId);
  }

  @Get('impersonate/active')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async listActiveImpersonations(@Req() req: RequestWithPrincipal, @Ip() ipAddress: string) {
    const actorId = req.user!.userId;
    return this.platformService.listActiveImpersonations(actorId, ipAddress);
  }

  @Get('audit')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async listPlatformAuditLogs(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('action') action?: string,
    @Query('tenantId') tenantId?: string,
    @Query('entityType') entityType?: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.listPlatformAuditLogs(actorId, ipAddress, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      action,
      tenantId,
      entityType,
    });
  }

  // ============================================================================
  // PLAN UPGRADE / ACCESS REQUESTS (SUPER ADMIN)
  // ============================================================================

  @Get('plan-requests')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async listPlanUpgradeRequests(
    @Req() req: RequestWithPrincipal,
    @Query('status') status?: string,
  ) {
    const actorId = req.user!.userId;
    return this.platformService.listPlanUpgradeRequests(actorId, status);
  }

  @Post('plan-requests/:id/approve')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async approvePlanUpgradeRequest(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') requestId: string,
    @Body() body: unknown,
  ) {
    const actorId = req.user!.userId;
    const validated = reviewPlanRequestSchema.safeParse(body);
    const reviewNote = validated.success ? validated.data.reviewNote : undefined;
    return this.platformService.approvePlanUpgradeRequest(
      actorId,
      ipAddress,
      requestId,
      reviewNote,
    );
  }

  @Post('plan-requests/:id/reject')
  @RateLimit({ max: 20, ttlMs: 60000 })
  @HttpCode(HttpStatus.OK)
  async rejectPlanUpgradeRequest(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') requestId: string,
    @Body() body: unknown,
  ) {
    const actorId = req.user!.userId;
    const validated = reviewPlanRequestSchema.safeParse(body);
    const reviewNote = validated.success ? validated.data.reviewNote : undefined;
    return this.platformService.rejectPlanUpgradeRequest(actorId, ipAddress, requestId, reviewNote);
  }
}
