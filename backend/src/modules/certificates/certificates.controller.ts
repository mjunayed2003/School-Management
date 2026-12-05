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
import { CertificateTypeCode } from '@prisma/client';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantsPublicService } from '../tenants/tenants.public-api.js';
import {
  CertificatePermissionGuard,
  RequireCertificatePermission,
} from './guards/certificate-permission.guard.js';
import { CertificatesService } from './services/certificates.service.js';
import {
  approveCertificateSchema,
  issueCertificateSchema,
  requestCertificateSchema,
  reviewCertificateSchema,
  revokeCertificateSchema,
  saveCertificateTemplateSchema,
} from './dto/certificate.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('certificates')
export class CertificatesController {
  constructor(
    @Inject(CertificatesService)
    private readonly certificatesService: CertificatesService,
    @Inject(TenantsPublicService)
    private readonly tenantsService: TenantsPublicService,
  ) {}

  /**
   * Helper: Resolves tenant ID from verified Host header or fallback tenant query/header.
   */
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
   * Anyone with a QR code or verification link can verify certificate authenticity.
   * Returns minimal non-PII verification status.
   */
  @Get('public/verify/:code')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async verifyPublic(
    @Param('code') code: string,
    @Headers('host') hostHeader?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    if (!code || typeof code !== 'string') {
      throw new BadRequestException('Verification code is required');
    }
    const tenantId = await this.resolveTenant(hostHeader, tenantQuery);
    return this.certificatesService.verifyCertificatePublic(tenantId, code.trim());
  }

  /**
   * Save or update certificate template (Admin only).
   */
  @Post('templates')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, CertificatePermissionGuard)
  @RequireCertificatePermission('certificate.approve')
  async saveTemplate(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = saveCertificateTemplateSchema.parse(body);
    return this.certificatesService.saveTemplate(tenantId, dto, principal);
  }

  /**
   * Get template by type code.
   */
  @Get('templates/:typeCode')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async getTemplate(@Req() req: RequestWithPrincipal, @Param('typeCode') typeCode: string) {
    const tenantId = req.user!.tenantId;
    if (!Object.values(CertificateTypeCode).includes(typeCode as CertificateTypeCode)) {
      throw new BadRequestException('Invalid certificate type code');
    }
    return this.certificatesService.getTemplate(tenantId, typeCode as CertificateTypeCode);
  }

  /**
   * List certificates with pagination and filters.
   */
  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async listCertificates(
    @Req() req: RequestWithPrincipal,
    @Query('studentId') studentId?: string,
    @Query('typeCode') typeCode?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;

    return this.certificatesService.listCertificates(
      tenantId,
      {
        studentId: studentId ?? undefined,
        typeCode: typeCode ? (typeCode as CertificateTypeCode) : undefined,
        status: status ?? undefined,
        page: page ? parseInt(page, 10) : 1,
        limit: limit ? parseInt(limit, 10) : 20,
      },
      principal,
    );
  }

  /**
   * Request a certificate.
   * Object-level security: Guardians can only request for linked children.
   */
  @Post('requests')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, CertificatePermissionGuard)
  @RequireCertificatePermission('certificate.request')
  async requestCertificate(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = requestCertificateSchema.parse(body);
    return this.certificatesService.requestCertificate(tenantId, dto, principal);
  }

  /**
   * Review a requested certificate.
   */
  @Post(':id/review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, CertificatePermissionGuard)
  @RequireCertificatePermission('certificate.approve')
  async reviewCertificate(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = reviewCertificateSchema.parse(body);
    return this.certificatesService.reviewCertificate(tenantId, id, dto, principal);
  }

  /**
   * Approve a certificate request.
   * Maker-checker: Requester cannot approve own request.
   */
  @Post(':id/approve')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, CertificatePermissionGuard)
  @RequireCertificatePermission('certificate.approve')
  async approveCertificate(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = approveCertificateSchema.parse(body);
    return this.certificatesService.approveCertificate(tenantId, id, dto, principal);
  }

  /**
   * Issue an approved certificate.
   * Generates sequential gap-free certificate number.
   * For TC, transitions student status to TRANSFERRED.
   */
  @Post(':id/issue')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, CertificatePermissionGuard)
  @RequireCertificatePermission('certificate.issue')
  async issueCertificate(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = issueCertificateSchema.parse(body);
    return this.certificatesService.issueCertificate(tenantId, id, dto, principal);
  }

  /**
   * Revoke a certificate.
   */
  @Post(':id/revoke')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, CertificatePermissionGuard)
  @RequireCertificatePermission('certificate.revoke')
  async revokeCertificate(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = revokeCertificateSchema.parse(body);
    return this.certificatesService.revokeCertificate(tenantId, id, dto, principal);
  }

  /**
   * Download certificate PDF.
   */
  @Get(':id/pdf')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  async downloadPdf(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;

    const pdfBuffer = await this.certificatesService.getCertificatePdf(tenantId, id, principal);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="certificate-${id}.pdf"`);
    res.setHeader('Content-Length', pdfBuffer.length.toString());
    res.end(pdfBuffer);
  }
}
