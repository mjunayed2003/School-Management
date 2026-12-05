import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  PromotionPermissionGuard,
  RequirePromotionPermission,
} from './guards/promotion-permission.guard.js';
import { PromotionService } from './services/promotion.service.js';
import {
  PromotionCommitSchema,
  PromotionOverrideActionSchema,
  PromotionPreviewQuerySchema,
  PromotionRollbackSchema,
  SavePromotionRuleSchema,
} from './dto/promotion.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['promotion', 'api/v1/promotion'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, PromotionPermissionGuard)
export class PromotionController {
  constructor(private readonly promotionService: PromotionService) {}

  @Post('rules')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.run')
  async saveRule(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = SavePromotionRuleSchema.parse(body);
    return this.promotionService.saveRule(principal.tenantId, dto, principal);
  }

  @Get('rules/:fromLevelId')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.run')
  async getRule(@Req() req: RequestWithPrincipal, @Param('fromLevelId') fromLevelId: string) {
    const principal = req.user!;
    return this.promotionService.getRule(principal.tenantId, fromLevelId);
  }

  @Post('preview')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.run')
  async previewPromotion(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = PromotionPreviewQuerySchema.parse(body);
    return this.promotionService.previewPromotion(principal.tenantId, dto, principal);
  }

  @Get('batches/:id')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.run')
  async getBatch(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.promotionService.getBatch(principal.tenantId, id);
  }

  @Patch('batches/:id/override')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.run')
  async overrideAction(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = PromotionOverrideActionSchema.parse(body);
    return this.promotionService.overrideStudentAction(principal.tenantId, id, dto, principal);
  }

  @Post('batches/commit')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.run')
  async commitPromotion(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = PromotionCommitSchema.parse(body);
    return this.promotionService.commitPromotion(principal.tenantId, dto, principal);
  }

  @Post('batches/rollback')
  @HttpCode(HttpStatus.OK)
  @RequirePromotionPermission('promotion.rollback')
  async rollbackPromotion(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = PromotionRollbackSchema.parse(body);
    return this.promotionService.rollbackPromotion(principal.tenantId, dto, principal);
  }
}
