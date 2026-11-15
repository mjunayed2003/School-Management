import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Tenant } from '@prisma/client';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { SuperAdminGuard } from '../../platform/guards/super-admin.guard.js';
import { CreateTenantDto } from '../dto/create-tenant.dto.js';
import { TenantsService } from '../services/tenants.service.js';

interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    sub?: string;
    userId?: string;
    tenantId?: string;
    role?: string;
    userType?: string;
  };
}

@Controller({ path: 'tenants', version: '1' })
export class TenantsController {
  constructor(
    @Inject(TenantsService)
    private readonly tenantsService: TenantsService,
  ) {}

  @Post()
  @UseGuards(SuperAdminGuard)
  @HttpCode(HttpStatus.CREATED)
  async createTenant(
    @Body() dto: CreateTenantDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<Tenant> {
    const actorId =
      req.user?.userId ?? req.user?.sub ?? req.user?.id ?? '00000000-0000-0000-0000-000000000000';
    const actorRole = req.user?.role ?? 'SUPER_ADMIN';

    return this.tenantsService.createTenant(dto, { actorId, actorRole });
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getTenantById(@Req() req: AuthenticatedRequest, @Param('id') id: string): Promise<Tenant> {
    const user = req.user;
    // Cross-tenant IDOR protection: A tenant principal can only inspect their own tenant metadata
    if (user?.userType !== 'super_admin' && user?.tenantId !== id) {
      throw new NotFoundException(`Tenant '${id}' not found`);
    }
    return this.tenantsService.findById(id);
  }

  @Get('by-subdomain/:subdomain')
  async getTenantBySubdomain(@Param('subdomain') subdomain: string) {
    const tenant = await this.tenantsService.findBySubdomain(subdomain);
    // Return strictly sanitized public branding fields, never internal audit keys
    return {
      id: tenant.id,
      name: tenant.name,
      nameBn: tenant.nameBn,
      nameEn: tenant.nameEn,
      subdomain: tenant.subdomain,
      slug: tenant.slug,
      institutionType: tenant.institutionType,
      status: tenant.status,
    };
  }
}
