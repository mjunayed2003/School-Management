import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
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
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import {
  ComplaintsPermissionGuard,
  RequireComplaintPermission,
} from './guards/complaints-permission.guard.js';
import { ComplaintsService } from './services/complaints.service.js';
import {
  AddComplaintNoteDto,
  CreateComplaintDto,
  QueryComplaintsDto,
  UpdateComplaintStatusDto,
} from './dto/complaints.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller('complaints')
export class ComplaintsController {
  constructor(
    @Inject(ComplaintsService)
    private readonly complaintsService: ComplaintsService,
  ) {}

  /**
   * Public (Anonymous) Complaint & Suggestion Submission.
   * Zero user identity or permanent IP recorded. Rate-limited to prevent abuse.
   */
  @Post('public')
  @RateLimit({ max: 5, ttlMs: 60000 })
  async submitPublicComplaint(
    @Body() dto: CreateComplaintDto,
    @Headers('x-tenant-id') tenantHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const tenantId = tenantHeader || tenantQuery;
    if (!tenantId || !UUID_REGEX.test(tenantId)) {
      throw new BadRequestException('Valid target tenant UUID is required');
    }
    // Force isAnonymous true for public endpoint
    dto.isAnonymous = true;
    return this.complaintsService.submitComplaint(tenantId, dto);
  }

  /**
   * Public Status Lookup via receipt tracking code.
   * Strictly returns non-PII status information (no internal notes, no submitter info).
   */
  @Get('public/status/:trackingCode')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async getPublicStatus(
    @Param('trackingCode') trackingCode: string,
    @Headers('x-tenant-id') tenantHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const tenantId = tenantHeader || tenantQuery;
    if (!tenantId || !UUID_REGEX.test(tenantId)) {
      throw new BadRequestException('Valid target tenant UUID is required');
    }
    return this.complaintsService.getPublicStatus(tenantId, trackingCode);
  }

  /**
   * Authenticated Complaint & Suggestion Submission.
   */
  @Post()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ComplaintsPermissionGuard)
  @RequireComplaintPermission('complaint.submit')
  async submitComplaint(@Body() dto: CreateComplaintDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.complaintsService.submitComplaint(principal.tenantId, dto, principal);
  }

  /**
   * Lists complaints.
   * Submitters see only their own submissions; Staff with complaint.manage see assigned/all.
   */
  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ComplaintsPermissionGuard)
  @RequireComplaintPermission('complaint.submit')
  async listComplaints(@Query() query: QueryComplaintsDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.complaintsService.listComplaints(principal.tenantId, query, principal);
  }

  /**
   * Retrieves complaint detail by ID.
   * Internal notes are hidden for submitters, visible only to complaint managers.
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ComplaintsPermissionGuard)
  @RequireComplaintPermission('complaint.submit')
  async getComplaintById(@Param('id') complaintId: string, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.complaintsService.getComplaintById(principal.tenantId, complaintId, principal);
  }

  /**
   * Updates complaint status, assignees, or final resolution summary.
   */
  @Put(':id/status')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ComplaintsPermissionGuard)
  @RequireComplaintPermission('complaint.manage')
  async updateStatus(
    @Param('id') complaintId: string,
    @Body() dto: UpdateComplaintStatusDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.complaintsService.updateComplaintStatus(
      principal.tenantId,
      complaintId,
      dto,
      principal,
    );
  }

  /**
   * Adds an internal staff investigation note (strictly hidden from submitter).
   */
  @Post(':id/notes')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, ComplaintsPermissionGuard)
  @RequireComplaintPermission('complaint.manage')
  async addInternalNote(
    @Param('id') complaintId: string,
    @Body() dto: AddComplaintNoteDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.complaintsService.addInternalNote(principal.tenantId, complaintId, dto, principal);
  }
}
