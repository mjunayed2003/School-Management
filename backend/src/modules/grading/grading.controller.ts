import {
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
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  type CalculateOverallRequestDto,
  calculateOverallRequestSchema,
  type CalculateSubjectRequestDto,
  calculateSubjectRequestSchema,
  type CreateGradeScaleDto,
  createGradeScaleSchema,
  type CreateGradingPolicyDto,
  createGradingPolicySchema,
  type UpdateGradeScaleDto,
  updateGradeScaleSchema,
  type UpdateGradingPolicyDto,
  updateGradingPolicySchema,
} from './dto/grading.dto.js';
import { GRADE_SCALE_PRESETS } from './engine/grade-scale.presets.js';
import {
  GradingPermissionGuard,
  RequireGradingPermission,
} from './guards/grading-permission.guard.js';
import { GradeScaleService } from './services/grade-scale.service.js';
import { GradingCalculationService } from './services/grading-calculation.service.js';
import { GradingPolicyService } from './services/grading-policy.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('grading')
@UseGuards(JwtAuthGuard, TenantAuthGuard, GradingPermissionGuard)
export class GradingController {
  constructor(
    @Inject(GradeScaleService) private readonly scaleService: GradeScaleService,
    @Inject(GradingPolicyService) private readonly policyService: GradingPolicyService,
    @Inject(GradingCalculationService)
    private readonly calculationService: GradingCalculationService,
  ) {}

  // ============================================================================
  // GRADE SCALES
  // ============================================================================

  @Get('scales/presets')
  @RequireGradingPermission('read')
  @RateLimit({ max: 60, ttlMs: 60000 })
  listPresets() {
    return Object.entries(GRADE_SCALE_PRESETS).map(([key, preset]) => ({
      key,
      name: preset.name,
      scaleType: preset.scaleType,
      rowCount: preset.rows.length,
    }));
  }

  @Post('scales')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createGradeScale(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createGradeScaleSchema.parse(body);
    return this.scaleService.createGradeScale(req.user!.tenantId, dto, req.user!.userId);
  }

  @Post('scales/preset/:presetKey')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createPresetGradeScale(
    @Req() req: RequestWithPrincipal,
    @Param('presetKey') presetKey: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE',
  ) {
    return this.scaleService.createPresetGradeScale(
      req.user!.tenantId,
      presetKey,
      req.user!.userId,
    );
  }

  @Get('scales')
  @RequireGradingPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listGradeScales(@Req() req: RequestWithPrincipal) {
    return this.scaleService.listGradeScales(req.user!.tenantId);
  }

  @Get('scales/:id')
  @RequireGradingPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getGradeScaleById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.scaleService.getGradeScaleById(req.user!.tenantId, id);
  }

  @Patch('scales/:id')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateGradeScale(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateGradeScaleSchema.parse(body);
    return this.scaleService.updateGradeScale(req.user!.tenantId, id, dto, req.user!.userId);
  }

  @Delete('scales/:id')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteGradeScale(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.scaleService.deleteGradeScale(req.user!.tenantId, id, req.user!.userId);
  }

  // ============================================================================
  // GRADING POLICIES
  // ============================================================================

  @Post('policies')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createGradingPolicy(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = createGradingPolicySchema.parse(body);
    return this.policyService.createGradingPolicy(req.user!.tenantId, dto, req.user!.userId);
  }

  @Get('policies')
  @RequireGradingPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listGradingPolicies(@Req() req: RequestWithPrincipal) {
    return this.policyService.listGradingPolicies(req.user!.tenantId);
  }

  @Get('policies/:id')
  @RequireGradingPermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getGradingPolicyById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.policyService.getGradingPolicyById(req.user!.tenantId, id);
  }

  @Patch('policies/:id')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateGradingPolicy(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateGradingPolicySchema.parse(body);
    return this.policyService.updateGradingPolicy(req.user!.tenantId, id, dto, req.user!.userId);
  }

  @Post('policies/:id/version')
  @RequireGradingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createNewPolicyVersion(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = updateGradingPolicySchema.parse(body);
    return this.policyService.createNewVersion(req.user!.tenantId, id, dto, req.user!.userId);
  }

  // ============================================================================
  // CALCULATION PREVIEW / EVALUATION
  // ============================================================================

  @Post('calculate/subject')
  @RequireGradingPermission('read')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 100, ttlMs: 60000 })
  async calculateSubjectResult(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = calculateSubjectRequestSchema.parse(body);
    return this.calculationService.calculateSubject(
      req.user!.tenantId,
      dto.policyId,
      dto.subject as any,
    );
  }

  @Post('calculate/overall')
  @RequireGradingPermission('read')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 100, ttlMs: 60000 })
  async calculateOverallResult(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = calculateOverallRequestSchema.parse(body);
    return this.calculationService.calculateOverall(
      req.user!.tenantId,
      dto.policyId,
      dto.studentId,
      dto.subjects as any,
      dto.rollNumber,
    );
  }
}
