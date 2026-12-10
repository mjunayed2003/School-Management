import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { TenantsPublicService } from '../tenants/tenants.public-api.js';
import {
  createAdmissionCycleSchema,
  updateAdmissionCycleSchema,
  type CreateAdmissionCycleDto,
  type UpdateAdmissionCycleDto,
} from './dto/admission-cycle.dto.js';
import {
  enrollApplicantSchema,
  enterTestMarksSchema,
  publicApplySchema,
  statusCheckSchema,
  updateApplicationStatusSchema,
  updateApplicationDetailsSchema,
  type EnrollApplicantDto,
  type EnterTestMarksDto,
  type PublicApplyDto,
  type StatusCheckDto,
  type UpdateApplicationStatusDto,
  type UpdateApplicationDetailsDto,
} from './dto/admission-application.dto.js';
import {
  freezeMeritListSchema,
  generateMeritListSchema,
  unfreezeMeritListSchema,
  type GenerateMeritListDto,
  type UnfreezeMeritListDto,
} from './dto/merit-list.dto.js';
import {
  AdmissionPermissionGuard,
  RequireAdmissionPermission,
} from './guards/admission-permission.guard.js';
import { AdmissionsService } from './services/admissions.service.js';
import { AdmissionFileService } from './services/admission-file.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('admissions')
export class AdmissionsController {
  constructor(
    @Inject(AdmissionsService)
    private readonly admissionsService: AdmissionsService,
    @Inject(AdmissionFileService)
    private readonly fileService: AdmissionFileService,
    @Inject(TenantsPublicService)
    private readonly tenantsService: TenantsPublicService,
  ) {}

  /**
   * Helper: Resolves tenant ID from verified Host header or fallback tenant query.
   */
  private async resolveTenantFromHost(
    hostHeader?: string,
    explicitTenantId?: string,
  ): Promise<string> {
    if (explicitTenantId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        explicitTenantId,
      );
      if (isUuid) {
        return explicitTenantId;
      }
    }

    if (hostHeader) {
      const hostWithoutPort = (hostHeader.split(':')[0] ?? '').toLowerCase();
      const parts = hostWithoutPort.split('.');
      const isLocalSubdomain = parts.length === 2 && parts[1] === 'localhost' && Boolean(parts[0]);
      if ((parts.length > 2 || isLocalSubdomain) && parts[0]) {
        const subdomain = parts[0].toLowerCase();
        try {
          const tenant = await this.tenantsService.findBySubdomain(subdomain);
          return tenant.id;
        } catch {
          throw new BadRequestException(`Unrecognized tenant subdomain: ${subdomain}`);
        }
      }
    }

    throw new BadRequestException('Tenant identifier or verified Host header is required');
  }

  // ============================================================================
  // PUBLIC ENDPOINTS (No login required, strictly rate-limited)
  // ============================================================================

  @Get('public/cycles')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async getPublicCycles(
    @Headers('host') hostHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const tenantId = await this.resolveTenantFromHost(hostHeader, tenantQuery);
    return this.admissionsService.getPublicOpenCycles(tenantId);
  }

  @Post('public/apply')
  @RateLimit({ max: 5, ttlMs: 60000 })
  async publicApply(
    @Body() body: unknown,
    @Req() req: Request,
    @Headers('host') hostHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const tenantId = await this.resolveTenantFromHost(hostHeader, tenantQuery);
    const validated = publicApplySchema.parse(body) as PublicApplyDto;
    return this.admissionsService.publicApply(tenantId, validated, req.ip);
  }

  @Post('public/status')
  @RateLimit({ max: 10, ttlMs: 60000 })
  async publicStatusCheck(
    @Body() body: unknown,
    @Headers('host') hostHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const tenantId = await this.resolveTenantFromHost(hostHeader, tenantQuery);
    const validated = statusCheckSchema.parse(body) as StatusCheckDto;
    return this.admissionsService.publicStatusCheck(tenantId, validated);
  }

  @Get('documents/view')
  @RateLimit({ max: 100, ttlMs: 60000 })
  async serveSignedDocument(
    @Query('tenantId') tenantId: string,
    @Query('path') storagePath: string,
    @Query('expiresAt') expiresAtStr: string,
    @Query('sig') signature: string,
    @Res() res: Response,
  ) {
    const expiresAt = parseInt(expiresAtStr, 10);
    if (!tenantId || !storagePath || isNaN(expiresAt) || !signature) {
      throw new BadRequestException('Missing signed URL parameters');
    }

    const { buffer, mimeType } = await this.fileService.verifyAndServeDocumentAsync(
      tenantId,
      storagePath,
      expiresAt,
      signature,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Length', buffer.length);
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  }

  // ============================================================================
  // PROTECTED STAFF ENDPOINTS
  // ============================================================================

  @Post('cycles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('manage')
  async createCycle(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = createAdmissionCycleSchema.parse(body) as CreateAdmissionCycleDto;
    return this.admissionsService.createCycle(principal.tenantId, validated, principal);
  }

  @Get('cycles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('read')
  async getCycles(@Req() req: RequestWithPrincipal, @Query('status') status?: string) {
    const principal = req.user!;
    return this.admissionsService.getCycles(principal.tenantId, status);
  }

  @Put('cycles/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('manage')
  async updateCycle(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) cycleId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateAdmissionCycleSchema.parse(body) as UpdateAdmissionCycleDto;
    return this.admissionsService.updateCycle(principal.tenantId, cycleId, validated, principal);
  }

  @Get('applications')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('read')
  async getApplications(
    @Req() req: RequestWithPrincipal,
    @Query('cycleId') cycleId?: string,
    @Query('status') status?: string,
  ) {
    const principal = req.user!;
    return this.admissionsService.getApplications(principal.tenantId, cycleId, status);
  }

  @Get('applications/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('read')
  async getApplicationById(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) applicationId: string,
  ) {
    const principal = req.user!;
    return this.admissionsService.getApplicationById(principal.tenantId, applicationId);
  }

  @Patch('applications/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('manage')
  async updateApplicationDetails(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateApplicationDetailsSchema.parse(body) as UpdateApplicationDetailsDto;
    return this.admissionsService.updateApplicationDetails(
      principal.tenantId,
      applicationId,
      validated,
      principal,
    );
  }

  @Post('applications/:id/status')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('review')
  async updateApplicationStatus(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = updateApplicationStatusSchema.parse(body) as UpdateApplicationStatusDto;
    return this.admissionsService.updateApplicationStatus(
      principal.tenantId,
      applicationId,
      validated,
      principal,
    );
  }

  @Post('applications/:id/test-marks')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('review')
  async enterTestMarks(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = enterTestMarksSchema.parse(body) as EnterTestMarksDto;
    return this.admissionsService.enterTestMarks(
      principal.tenantId,
      applicationId,
      validated,
      principal,
    );
  }

  @Get('merit-lists')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('read')
  async getMeritLists(@Req() req: RequestWithPrincipal, @Query('cycleId') cycleId?: string) {
    const principal = req.user!;
    return this.admissionsService.getMeritLists(principal.tenantId, cycleId);
  }

  @Post('merit-lists/generate')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('manage')
  async generateMeritList(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const validated = generateMeritListSchema.parse(body) as GenerateMeritListDto;
    return this.admissionsService.generateMeritList(principal.tenantId, validated, principal);
  }

  @Post('merit-lists/:id/freeze')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('manage')
  async freezeMeritList(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) listId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    freezeMeritListSchema.parse({ listId, ...(typeof body === 'object' && body ? body : {}) });
    return this.admissionsService.freezeMeritList(principal.tenantId, listId, principal);
  }

  @Post('merit-lists/:id/unfreeze')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('manage')
  async unfreezeMeritList(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) listId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = unfreezeMeritListSchema.parse({
      listId,
      ...(typeof body === 'object' && body ? body : {}),
    }) as UnfreezeMeritListDto;
    return this.admissionsService.unfreezeMeritList(principal.tenantId, validated, principal);
  }

  @Post('applications/:id/enroll')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('enroll')
  async enrollApplicant(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) applicationId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const validated = enrollApplicantSchema.parse(body) as EnrollApplicantDto;
    return this.admissionsService.enrollApplicant(
      principal.tenantId,
      applicationId,
      validated,
      principal,
    );
  }

  @Get('documents/:id/signed-url')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, AdmissionPermissionGuard)
  @RequireAdmissionPermission('read')
  async getSignedDocumentUrl(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) documentId: string,
  ) {
    const principal = req.user!;
    return this.admissionsService.getSignedDocumentDownloadUrl(principal.tenantId, documentId);
  }
}
