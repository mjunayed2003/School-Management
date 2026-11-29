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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  CreateDiscountRuleSchema,
  CreateFeeHeadSchema,
  CreateFeePlanItemSchema,
  CreateFeePlanSchema,
  CreateInstallmentScheduleSchema,
  CreateLateFineRuleSchema,
  CreateStudentCategorySchema,
  FeeCalculationRequestSchema,
  UpdateFeeHeadSchema,
  UpdateFeePlanItemSchema,
  UpdateFeePlanSchema,
  UpdateStudentCategorySchema,
} from './dto/fee-structure.dto.js';
import { FeePermissionGuard, RequireFeePermission } from './guards/fee-permission.guard.js';
import { FeeCalculationService } from './services/fee-calculation.service.js';
import { FeeStructureService } from './services/fee-structure.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

function serializeBigInt<T>(obj: T): any {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === 'bigint') return obj.toString();
  if (Array.isArray(obj)) return obj.map(serializeBigInt);
  if (typeof obj === 'object') {
    if (obj instanceof Date) return obj;
    const result: Record<string, any> = {};
    for (const [key, val] of Object.entries(obj)) {
      result[key] = serializeBigInt(val);
    }
    return result;
  }
  return obj;
}

@Controller('fee-structure')
@UseGuards(JwtAuthGuard, TenantAuthGuard, FeePermissionGuard)
export class FeeStructureController {
  constructor(
    @Inject(FeeStructureService) private readonly feeService: FeeStructureService,
    @Inject(FeeCalculationService) private readonly calculationService: FeeCalculationService,
  ) {}

  // ============================================================================
  // FEE HEADS
  // ============================================================================

  @Post('heads')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createFeeHead(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = CreateFeeHeadSchema.parse(body);
    const result = await this.feeService.createFeeHead(req.user!.tenantId, dto, req.user!.userId);
    return serializeBigInt(result);
  }

  @Get('heads')
  @RequireFeePermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listFeeHeads(@Req() req: RequestWithPrincipal) {
    const result = await this.feeService.listFeeHeads(req.user!.tenantId);
    return serializeBigInt(result);
  }

  @Get('heads/:id')
  @RequireFeePermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getFeeHeadById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const result = await this.feeService.getFeeHeadById(req.user!.tenantId, id);
    return serializeBigInt(result);
  }

  @Patch('heads/:id')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateFeeHead(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = UpdateFeeHeadSchema.parse(body);
    const result = await this.feeService.updateFeeHead(
      req.user!.tenantId,
      id,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Delete('heads/:id')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteFeeHead(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.feeService.deleteFeeHead(req.user!.tenantId, id, req.user!.userId);
  }

  // ============================================================================
  // STUDENT CATEGORIES
  // ============================================================================

  @Post('categories')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createStudentCategory(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = CreateStudentCategorySchema.parse(body);
    const result = await this.feeService.createStudentCategory(
      req.user!.tenantId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Get('categories')
  @RequireFeePermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listStudentCategories(@Req() req: RequestWithPrincipal) {
    const result = await this.feeService.listStudentCategories(req.user!.tenantId);
    return serializeBigInt(result);
  }

  @Get('categories/:id')
  @RequireFeePermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getStudentCategoryById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const result = await this.feeService.getStudentCategoryById(req.user!.tenantId, id);
    return serializeBigInt(result);
  }

  @Patch('categories/:id')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateStudentCategory(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = UpdateStudentCategorySchema.parse(body);
    const result = await this.feeService.updateStudentCategory(
      req.user!.tenantId,
      id,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Delete('categories/:id')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteStudentCategory(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.feeService.deleteStudentCategory(req.user!.tenantId, id, req.user!.userId);
  }

  // ============================================================================
  // FEE PLANS
  // ============================================================================

  @Post('plans')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createFeePlan(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = CreateFeePlanSchema.parse(body);
    const result = await this.feeService.createFeePlan(req.user!.tenantId, dto, req.user!.userId);
    return serializeBigInt(result);
  }

  @Get('plans')
  @RequireFeePermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async listFeePlans(
    @Req() req: RequestWithPrincipal,
    @Query('academicYearId') academicYearId?: string,
  ) {
    const result = await this.feeService.listFeePlans(req.user!.tenantId, academicYearId);
    return serializeBigInt(result);
  }

  @Get('plans/:id')
  @RequireFeePermission('read')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async getFeePlanById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const result = await this.feeService.getFeePlanById(req.user!.tenantId, id);
    return serializeBigInt(result);
  }

  @Patch('plans/:id')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateFeePlan(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = UpdateFeePlanSchema.parse(body);
    const result = await this.feeService.updateFeePlan(
      req.user!.tenantId,
      id,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Post('plans/:id/lock')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async lockFeePlan(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const result = await this.feeService.lockFeePlan(req.user!.tenantId, id, req.user!.userId);
    return serializeBigInt(result);
  }

  @Post('plans/:id/new-version')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async createNewVersion(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const result = await this.feeService.createNewVersion(req.user!.tenantId, id, req.user!.userId);
    return serializeBigInt(result);
  }

  @Delete('plans/:id')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async deleteFeePlan(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    return this.feeService.deleteFeePlan(req.user!.tenantId, id, req.user!.userId);
  }

  // ============================================================================
  // PLAN ITEMS, INSTALLMENTS, DISCOUNTS, FINES
  // ============================================================================

  @Post('plans/:id/items')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async addFeePlanItem(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Body() body: unknown,
  ) {
    const dto = CreateFeePlanItemSchema.parse(body);
    const result = await this.feeService.addFeePlanItem(
      req.user!.tenantId,
      planId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Delete('plans/:id/items/:itemId')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async removeFeePlanItem(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.feeService.removeFeePlanItem(req.user!.tenantId, planId, itemId, req.user!.userId);
  }

  @Patch('plans/:id/items/:itemId')
  @RequireFeePermission('manage')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async updateFeePlanItem(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Param('itemId') itemId: string,
    @Body() body: unknown,
  ) {
    const dto = UpdateFeePlanItemSchema.parse(body);
    const result = await this.feeService.updateFeePlanItem(
      req.user!.tenantId,
      planId,
      itemId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Post('plans/:id/items/upsert')
  @RequireFeePermission('manage')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async upsertFeePlanItem(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Body() body: unknown,
  ) {
    const dto = CreateFeePlanItemSchema.parse(body);
    const result = await this.feeService.upsertFeePlanItem(
      req.user!.tenantId,
      planId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Post('initialize-defaults')
  @RequireFeePermission('manage')
  @RateLimit({ max: 10, ttlMs: 60000 })
  async initializeDefaults(@Req() req: RequestWithPrincipal) {
    const result = await this.feeService.initializeDefaultStructure(
      req.user!.tenantId,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Post('plans/:id/installments')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async addInstallmentSchedule(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Body() body: unknown,
  ) {
    const dto = CreateInstallmentScheduleSchema.parse(body);
    const result = await this.feeService.addInstallmentSchedule(
      req.user!.tenantId,
      planId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Delete('plans/:id/installments/:scheduleId')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async removeInstallmentSchedule(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Param('scheduleId') scheduleId: string,
  ) {
    return this.feeService.removeInstallmentSchedule(
      req.user!.tenantId,
      planId,
      scheduleId,
      req.user!.userId,
    );
  }

  @Post('plans/:id/discounts')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async addDiscountRule(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Body() body: unknown,
  ) {
    const dto = CreateDiscountRuleSchema.parse(body);
    const result = await this.feeService.addDiscountRule(
      req.user!.tenantId,
      planId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Delete('plans/:id/discounts/:ruleId')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async removeDiscountRule(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Param('ruleId') ruleId: string,
  ) {
    return this.feeService.removeDiscountRule(req.user!.tenantId, planId, ruleId, req.user!.userId);
  }

  @Post('plans/:id/late-fines')
  @RequireFeePermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async addLateFineRule(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Body() body: unknown,
  ) {
    const dto = CreateLateFineRuleSchema.parse(body);
    const result = await this.feeService.addLateFineRule(
      req.user!.tenantId,
      planId,
      dto,
      req.user!.userId,
    );
    return serializeBigInt(result);
  }

  @Delete('plans/:id/late-fines/:ruleId')
  @RequireFeePermission('manage')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 30, ttlMs: 60000 })
  async removeLateFineRule(
    @Req() req: RequestWithPrincipal,
    @Param('id') planId: string,
    @Param('ruleId') ruleId: string,
  ) {
    return this.feeService.removeLateFineRule(req.user!.tenantId, planId, ruleId, req.user!.userId);
  }

  // ============================================================================
  // CALCULATION PREVIEW
  // ============================================================================

  @Post('calculate')
  @RequireFeePermission('read')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async calculateStudentFees(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = FeeCalculationRequestSchema.parse(body);
    const result = await this.calculationService.calculateFees(req.user!.tenantId, dto);
    return serializeBigInt(result);
  }
}
