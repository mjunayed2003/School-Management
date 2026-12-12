import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import {
  RequireVisitorPermission,
  VisitorsPermissionGuard,
} from './guards/visitors-permission.guard.js';
import { VisitorsService } from './services/visitors.service.js';
import {
  CheckInVisitorDto,
  CheckOutVisitorDto,
  CreateBlacklistEntryDto,
  PreRegisterVisitorDto,
  QueryVisitorsDto,
} from './dto/visitors.dto.js';
import type {
  DailyVisitorReport,
  VisitorBadgeDetail,
  VisitorBlacklistDetail,
  VisitorLogDetail,
} from './visitors.types.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('visitors')
@UseGuards(JwtAuthGuard, TenantAuthGuard, VisitorsPermissionGuard)
export class VisitorsController {
  constructor(
    @Inject(VisitorsService)
    private readonly visitorsService: VisitorsService,
  ) {}

  /**
   * Pre-registers a prospective visitor.
   * Checks institutional security blacklist and encrypts sensitive ID numbers.
   */
  @Post('pre-register')
  @RequireVisitorPermission('visitor.register')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async preRegisterVisitor(
    @Req() req: RequestWithPrincipal,
    @Body() dto: PreRegisterVisitorDto,
  ): Promise<VisitorLogDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.preRegisterVisitor(principal.tenantId, dto, principal);
  }

  /**
   * Gate Check-in: Checks blacklist, assigns badge number, records gate officer, notifies host.
   */
  @Post(':id/check-in')
  @RequireVisitorPermission('visitor.log')
  async checkInVisitor(
    @Req() req: RequestWithPrincipal,
    @Param('id') visitorId: string,
    @Body() dto: CheckInVisitorDto,
  ): Promise<VisitorLogDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.checkInVisitor(principal.tenantId, visitorId, dto, principal);
  }

  /**
   * Gate Check-out: Records check-out timestamp and closes visitor stay.
   */
  @Post(':id/check-out')
  @RequireVisitorPermission('visitor.log')
  async checkOutVisitor(
    @Req() req: RequestWithPrincipal,
    @Param('id') visitorId: string,
    @Body() dto: CheckOutVisitorDto,
  ): Promise<VisitorLogDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.checkOutVisitor(principal.tenantId, visitorId, dto, principal);
  }

  /**
   * Cancels a pre-registered visitor pass before gate check-in.
   */
  @Post(':id/cancel')
  @RequireVisitorPermission('visitor.register')
  async cancelVisitor(
    @Req() req: RequestWithPrincipal,
    @Param('id') visitorId: string,
  ): Promise<VisitorLogDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.cancelVisitor(principal.tenantId, visitorId, principal);
  }

  /**
   * Daily visitor report: counts and overstay monitoring.
   */
  @Get('reports/daily')
  @RequireVisitorPermission('visitor.manage')
  async getDailyReport(
    @Req() req: RequestWithPrincipal,
    @Query('date') date?: string,
  ): Promise<DailyVisitorReport> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.getDailyReport(principal.tenantId, date || '', principal);
  }

  /**
   * Adds an individual to institutional visitor blacklist.
   */
  @Post('blacklist')
  @RequireVisitorPermission('visitor.manage')
  async addToBlacklist(
    @Req() req: RequestWithPrincipal,
    @Body() dto: CreateBlacklistEntryDto,
  ): Promise<VisitorBlacklistDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.addToBlacklist(principal.tenantId, dto, principal);
  }

  /**
   * Lists active blacklist entries.
   */
  @Get('blacklist')
  @RequireVisitorPermission('visitor.manage')
  async listBlacklist(@Req() req: RequestWithPrincipal): Promise<VisitorBlacklistDetail[]> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.listBlacklist(principal.tenantId, principal);
  }

  /**
   * Deactivates a blacklist record.
   */
  @Delete('blacklist/:id')
  @RequireVisitorPermission('visitor.manage')
  async removeFromBlacklist(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
  ): Promise<{ success: boolean }> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.removeFromBlacklist(principal.tenantId, id, principal);
  }

  /**
   * Lists visitors with pagination and filters.
   */
  @Get()
  @RequireVisitorPermission('visitor.log')
  async listVisitors(
    @Req() req: RequestWithPrincipal,
    @Query() query: QueryVisitorsDto,
  ): Promise<{ data: VisitorLogDetail[]; total: number }> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.listVisitors(principal.tenantId, query, principal);
  }

  /**
   * Retrieves visitor badge detail with HMAC/hash token for verification.
   */
  @Get(':id/badge')
  @RequireVisitorPermission('visitor.log')
  async getVisitorBadge(
    @Req() req: RequestWithPrincipal,
    @Param('id') visitorId: string,
  ): Promise<VisitorBadgeDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.getVisitorBadge(principal.tenantId, visitorId, principal);
  }

  /**
   * Retrieves visitor log by ID with masked ID numbers.
   */
  @Get(':id')
  @RequireVisitorPermission('visitor.log')
  async getVisitorById(
    @Req() req: RequestWithPrincipal,
    @Param('id') visitorId: string,
  ): Promise<VisitorLogDetail> {
    const principal = this.getPrincipal(req);
    return this.visitorsService.getVisitorById(principal.tenantId, visitorId, principal);
  }

  private getPrincipal(req: RequestWithPrincipal): AuthenticatedPrincipal {
    if (!req.user || !req.user.tenantId || !req.user.userId) {
      throw new BadRequestException('Authenticated principal context is required');
    }
    return req.user;
  }
}
