import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  HealthPermissionGuard,
  RequireHealthPermission,
} from './guards/health-permission.guard.js';
import { HealthRecordsService } from './services/health-records.service.js';
import {
  requestHealthUpdateSchema,
  reviewHealthUpdateSchema,
  upsertHealthRecordSchema,
} from './dto/health.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('health')
@UseGuards(JwtAuthGuard, TenantAuthGuard, HealthPermissionGuard)
export class HealthRecordsController {
  constructor(
    @Inject(HealthRecordsService)
    private readonly healthService: HealthRecordsService,
  ) {}

  /**
   * Retrieves full health record (Health Staff / Principal / Guardian only).
   */
  @Get('students/:studentId')
  @RequireHealthPermission('health.read')
  async getHealthRecord(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
    @Query('reasonCode') reasonCode?: string,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.healthService.getHealthRecord(
      tenantId,
      studentId,
      principal,
      reasonCode || 'CARE',
      ip,
      userAgent,
    );
  }

  /**
   * Emergency Summary View:
   * Optimized for fast triage during campus emergency. Accessible by Class Teachers.
   */
  @Get('students/:studentId/emergency-summary')
  @RequireHealthPermission('health.emergency')
  async getEmergencySummary(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.healthService.getEmergencySummary(tenantId, studentId, principal, ip, userAgent);
  }

  /**
   * Upserts health record by designated health staff.
   */
  @Put('students/:studentId')
  @RequireHealthPermission('health.write')
  async upsertHealthRecord(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = upsertHealthRecordSchema.parse(body);
    return this.healthService.upsertHealthRecord(tenantId, studentId, dto, principal);
  }

  /**
   * Guardian submits proposed health updates for staff approval.
   */
  @Post('students/:studentId/request-update')
  @RequireHealthPermission('health.read')
  async requestUpdate(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = requestHealthUpdateSchema.parse(body);
    return this.healthService.submitGuardianUpdateRequest(tenantId, studentId, dto, principal);
  }

  /**
   * Health staff approves or rejects guardian update request.
   */
  @Post('requests/:requestId/review')
  @RequireHealthPermission('health.write')
  async reviewUpdate(
    @Req() req: RequestWithPrincipal,
    @Param('requestId') requestId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = reviewHealthUpdateSchema.parse(body);
    return this.healthService.reviewUpdateRequest(tenantId, requestId, dto, principal);
  }
}
