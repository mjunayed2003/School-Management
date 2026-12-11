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
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  ScholarshipPermissionGuard,
  RequireScholarshipPermission,
} from './guards/scholarship-permission.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { ScholarshipsService } from './services/scholarships.service.js';
import {
  createScholarshipSchemeSchema,
  updateScholarshipSchemeSchema,
  schemeQuerySchema,
} from './dto/scheme.dto.js';
import {
  submitScholarshipApplicationSchema,
  reviewScholarshipApplicationSchema,
  applicationQuerySchema,
} from './dto/application.dto.js';
import { disburseScholarshipSchema } from './dto/disbursement.dto.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['scholarships', 'api/scholarships', 'api/v1/scholarships'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, ScholarshipPermissionGuard)
export class ScholarshipsController {
  constructor(
    @Inject(ScholarshipsService)
    private readonly scholarshipsService: ScholarshipsService,
  ) {}

  // 1. Schemes
  @Post('schemes')
  @RequireScholarshipPermission('scholarship.manage')
  async createScheme(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createScholarshipSchemeSchema.parse(body);
    return this.scholarshipsService.createScheme(principal.tenantId, dto, principal);
  }

  @Get('schemes')
  @RequireScholarshipPermission('scholarship.read')
  async listSchemes(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = schemeQuerySchema.parse(query);
    return this.scholarshipsService.listSchemes(principal.tenantId, q);
  }

  @Get('schemes/:id')
  @RequireScholarshipPermission('scholarship.read')
  async getScheme(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.scholarshipsService.getScheme(principal.tenantId, id);
  }

  @Put('schemes/:id')
  @RequireScholarshipPermission('scholarship.manage')
  async updateScheme(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateScholarshipSchemeSchema.parse(body);
    return this.scholarshipsService.updateScheme(principal.tenantId, id, dto, principal);
  }

  // 2. Applications
  @Post('applications')
  @RequireScholarshipPermission('scholarship.apply')
  async submitApplication(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = submitScholarshipApplicationSchema.parse(body);
    return this.scholarshipsService.submitApplication(principal.tenantId, dto, principal);
  }

  @Get('applications')
  @RequireScholarshipPermission('scholarship.read')
  async listApplications(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = applicationQuerySchema.parse(query);
    return this.scholarshipsService.listApplications(principal.tenantId, q, principal);
  }

  @Post('applications/:id/review')
  @RequireScholarshipPermission('scholarship.manage')
  async reviewApplication(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = reviewScholarshipApplicationSchema.parse(body);
    return this.scholarshipsService.reviewApplication(principal.tenantId, id, dto, principal);
  }

  // 3. Disbursement
  @Post('disburse')
  @RequireScholarshipPermission('scholarship.manage')
  async disburse(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = disburseScholarshipSchema.parse(body);
    return this.scholarshipsService.disburseScholarship(principal.tenantId, dto, principal);
  }
}
