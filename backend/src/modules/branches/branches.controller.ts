import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import type { z } from 'zod';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  BranchPermissionGuard,
  RequireBranchPermission,
} from './guards/branch-permission.guard.js';
import { BRANCH_PERMISSIONS } from './branches.constants.js';
import { BranchesService } from './services/branches.service.js';
import { BranchTransferService } from './services/branch-transfer.service.js';
import { BranchTeacherService } from './services/branch-teacher.service.js';
import { OrgDashboardService } from './services/org-dashboard.service.js';
import {
  assignTeacherBranchSchema,
  createBranchSchema,
  switchBranchSchema,
  transferStudentSchema,
  updateBranchSchema,
} from './dto/branch.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

function parseOrBadRequest<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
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

@Controller(['branches', 'api/v1/branches'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, BranchPermissionGuard)
export class BranchesController {
  constructor(
    private readonly branchesService: BranchesService,
    private readonly transferService: BranchTransferService,
    private readonly teacherService: BranchTeacherService,
    private readonly orgDashboardService: OrgDashboardService,
  ) {}

  // ============================================================================
  // BRANCH MANAGEMENT ENDPOINTS
  // ============================================================================

  @Post()
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async createBranch(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = parseOrBadRequest(createBranchSchema, body);
    return this.branchesService.createBranch(principal.tenantId, dto, principal);
  }

  @Get()
  async listBranches(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.branchesService.listBranches(principal.tenantId, principal);
  }

  @Get('dashboard/consolidated')
  @RequireBranchPermission(BRANCH_PERMISSIONS.ORG_DASHBOARD_READ)
  async getConsolidatedDashboard(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.orgDashboardService.getConsolidatedMetrics(principal.tenantId, principal);
  }

  @Get('transfers')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async listTransfers(@Req() req: RequestWithPrincipal, @Query('limit') limit?: string) {
    const principal = req.user!;
    const parsedLimit = limit ? Number.parseInt(limit, 10) : undefined;
    return this.transferService.listTransferHistory(
      principal.tenantId,
      principal,
      Number.isFinite(parsedLimit) ? parsedLimit : undefined,
    );
  }

  @Get(':id')
  async getBranchById(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) branchId: string,
  ) {
    const principal = req.user!;
    return this.branchesService.getBranchById(principal.tenantId, branchId, principal);
  }

  @Put(':id')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async updateBranch(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) branchId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = parseOrBadRequest(updateBranchSchema, body);
    return this.branchesService.updateBranch(principal.tenantId, branchId, dto, principal);
  }

  @Delete(':id')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async deleteBranch(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) branchId: string,
  ) {
    const principal = req.user!;
    return this.branchesService.deleteBranch(principal.tenantId, branchId, principal);
  }

  @Post('switch')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_SWITCH)
  async switchBranch(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = parseOrBadRequest(switchBranchSchema, body);
    return this.branchesService.switchBranch(principal.tenantId, principal, dto);
  }

  // ============================================================================
  // CROSS-BRANCH STUDENT TRANSFER ENDPOINTS
  // ============================================================================

  @Post('transfers')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async transferStudent(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = parseOrBadRequest(transferStudentSchema, body);
    return this.transferService.transferStudent(principal.tenantId, dto, principal);
  }

  @Get('transfers/student/:studentId')
  async getStudentTransferHistory(
    @Req() req: RequestWithPrincipal,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const principal = req.user!;
    return this.transferService.getStudentTransferHistory(principal.tenantId, studentId, principal);
  }

  // ============================================================================
  // SHARED TEACHER BRANCH ASSIGNMENT ENDPOINTS
  // ============================================================================

  @Post('teachers/assign')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async assignTeacherToBranch(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = parseOrBadRequest(assignTeacherBranchSchema, body);
    return this.teacherService.assignTeacherToBranch(principal.tenantId, dto, principal);
  }

  @Get('teachers/:teacherId/assignments')
  async getTeacherBranchAssignments(
    @Req() req: RequestWithPrincipal,
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
  ) {
    const principal = req.user!;
    return this.teacherService.getTeacherBranchAssignments(
      principal.tenantId,
      teacherId,
      principal,
    );
  }

  @Delete('teachers/:teacherId/assignments/:branchId')
  @RequireBranchPermission(BRANCH_PERMISSIONS.BRANCH_MANAGE)
  async removeTeacherFromBranch(
    @Req() req: RequestWithPrincipal,
    @Param('teacherId', ParseUUIDPipe) teacherId: string,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    const principal = req.user!;
    return this.teacherService.removeTeacherFromBranch(
      principal.tenantId,
      teacherId,
      branchId,
      principal,
    );
  }
}
