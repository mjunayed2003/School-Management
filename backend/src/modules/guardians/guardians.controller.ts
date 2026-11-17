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
  type CreateGuardianDto,
  createGuardianSchema,
  type GuardianQueryDto,
  guardianQuerySchema,
  type LinkStudentDto,
  linkStudentSchema,
  type UpdateGuardianDto,
  updateGuardianSchema,
} from './dto/guardian.dto.js';
import {
  GuardianPermissionGuard,
  RequireGuardianPermission,
} from './guards/guardian-permission.guard.js';
import { GuardiansService } from './guardians.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('guardians')
@UseGuards(JwtAuthGuard, TenantAuthGuard, GuardianPermissionGuard)
export class GuardiansController {
  constructor(
    @Inject(GuardiansService)
    private readonly guardiansService: GuardiansService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @RequireGuardianPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async createGuardian(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createGuardianSchema.parse(body) as CreateGuardianDto;
    return this.guardiansService.createGuardian(principal.tenantId, dto, principal);
  }

  @Get()
  @RequireGuardianPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async listGuardians(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const parsedQuery = guardianQuerySchema.parse(query) as GuardianQueryDto;
    return this.guardiansService.listGuardians(principal.tenantId, parsedQuery, principal);
  }

  @Get(':id')
  @RequireGuardianPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async getGuardian(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.guardiansService.getGuardian(principal.tenantId, id, principal);
  }

  @Patch(':id')
  @RequireGuardianPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async updateGuardian(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateGuardianSchema.parse(body) as UpdateGuardianDto;
    return this.guardiansService.updateGuardian(principal.tenantId, id, dto, principal);
  }

  @Delete(':id')
  @RequireGuardianPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 20 })
  async deleteGuardian(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.guardiansService.deleteGuardian(principal.tenantId, id, principal);
  }

  @Post(':id/students')
  @HttpCode(HttpStatus.CREATED)
  @RequireGuardianPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async linkStudent(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = linkStudentSchema.parse(body) as LinkStudentDto;
    return this.guardiansService.linkStudent(principal.tenantId, id, dto, principal);
  }

  @Delete(':id/students/:studentId')
  @RequireGuardianPermission('manage')
  @RateLimit({ ttlMs: 60000, max: 20 })
  async unlinkStudent(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    return this.guardiansService.unlinkStudent(principal.tenantId, id, studentId, principal);
  }

  @Get('students/:studentId/siblings')
  @RequireGuardianPermission('read')
  @RateLimit({ ttlMs: 60000, max: 100 })
  async getStudentSiblings(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    return this.guardiansService.getStudentSiblings(principal.tenantId, studentId, principal);
  }
}
