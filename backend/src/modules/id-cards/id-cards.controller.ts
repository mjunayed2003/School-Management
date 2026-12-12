import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantsPublicService } from '../tenants/tenants.public-api.js';
import {
  IdCardPermissionGuard,
  RequireIdCardPermission,
} from './guards/id-card-permission.guard.js';
import { IdCardsService } from './services/id-cards.service.js';
import {
  deactivateIdCardSchema,
  generateBatchStudentIdCardsSchema,
  generateSingleIdCardSchema,
  reissueIdCardSchema,
} from './dto/id-card.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('id-cards')
export class IdCardsController {
  constructor(
    @Inject(IdCardsService)
    private readonly idCardsService: IdCardsService,
    @Inject(TenantsPublicService)
    private readonly tenantsService: TenantsPublicService,
  ) {}

  private async resolveTenant(hostHeader?: string, explicitTenantId?: string): Promise<string> {
    if (explicitTenantId) {
      const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        explicitTenantId,
      );
      if (isUuid) {
        return explicitTenantId;
      }
    }

    if (hostHeader) {
      const hostWithoutPort = hostHeader.split(':')[0] ?? '';
      const parts = hostWithoutPort.split('.');
      if (parts.length > 2 && parts[0]) {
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

  /**
   * PUBLIC, RATE-LIMITED Verification Endpoint.
   * Anyone scanning an ID card's QR code hits this endpoint.
   * Verifies the opaque cryptographic token; rejects deactivated/lost cards.
   */
  @Get('public/verify')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async verifyPublic(
    @Query('token') token: string,
    @Headers('host') hostHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    if (!token || typeof token !== 'string') {
      throw new BadRequestException('ID card security token is required');
    }
    const tenantId = await this.resolveTenant(hostHeader, tenantQuery);
    return this.idCardsService.verifyOpaqueTokenPublic(tenantId, token.trim());
  }

  /**
   * Generates student ID cards in batch for a section.
   */
  @Post('generate/section')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async generateSectionBatch(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = generateBatchStudentIdCardsSchema.parse(body);
    return this.idCardsService.generateSectionBatch(tenantId, dto, principal);
  }

  /**
   * Generates a single ID card for student or staff.
   */
  @Post('generate/single')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async generateSingle(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = generateSingleIdCardSchema.parse(body);
    return this.idCardsService.generateSingleCard(tenantId, dto, principal);
  }

  /**
   * Deactivates a lost or damaged ID card.
   */
  @Post(':id/deactivate')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async deactivateCard(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = deactivateIdCardSchema.parse(body);
    return this.idCardsService.deactivateCard(tenantId, id, dto, principal);
  }

  /**
   * Reissues an ID card (marks previous as REPLACED and creates new).
   */
  @Post(':id/reissue')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async reissueCard(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = reissueIdCardSchema.parse(body);
    return this.idCardsService.reissueCard(tenantId, id, dto, principal);
  }

  /**
   * Lists ID cards with pagination.
   */
  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async listCards(
    @Req() req: RequestWithPrincipal,
    @Query('sectionId') sectionId?: string,
    @Query('studentId') studentId?: string,
    @Query('userId') userId?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const tenantId = req.user!.tenantId;
    return this.idCardsService.listCards(tenantId, {
      sectionId: sectionId ?? undefined,
      studentId: studentId ?? undefined,
      userId: userId ?? undefined,
      status: status ?? undefined,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  /**
   * Downloads print-ready PDF for a single card.
   */
  @Get(':id/pdf')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async downloadSinglePdf(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const tenantId = req.user!.tenantId;
    const pdfBuffer = await this.idCardsService.getIdCardPdf(tenantId, id);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="idcard-${id}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length.toString());
    res.end(pdfBuffer);
  }

  /**
   * Downloads print-ready batch PDF for an entire section.
   */
  @Get('section/batch-pdf')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, IdCardPermissionGuard)
  @RequireIdCardPermission('idcard.generate')
  async downloadSectionBatchPdf(
    @Req() req: RequestWithPrincipal,
    @Query('sectionId') sectionId: string,
    @Query('academicYearId') academicYearId: string,
    @Res() res: Response,
  ) {
    if (!sectionId || !academicYearId) {
      throw new BadRequestException('sectionId and academicYearId are required');
    }
    const tenantId = req.user!.tenantId;
    const pdfBuffer = await this.idCardsService.getSectionBatchPdf(
      tenantId,
      sectionId,
      academicYearId,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="idcards-section-${sectionId}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length.toString());
    res.end(pdfBuffer);
  }
}
