import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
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
import { UpdateBrandingSchema } from './dto/branding.dto.js';
import {
  BrandingPermissionGuard,
  RequireBrandingPermission,
} from './guards/branding-permission.guard.js';
import { BrandingService } from './services/branding.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('branding')
export class BrandingController {
  constructor(@Inject(BrandingService) private readonly brandingService: BrandingService) {}

  // ============================================================================
  // PUBLIC ENDPOINTS (No Auth Required)
  // ============================================================================

  @Get('public')
  @RateLimit({ max: 120, ttlMs: 60000 })
  async getPublicLoginBranding(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
    @Query('tenantId') tenantQuery?: string,
  ) {
    const effectiveHost = (xForwardedHost || hostHeader || '').split(',')[0]?.trim();
    let identifier = tenantQuery;
    if (!identifier && effectiveHost) {
      // Extract subdomain from host (supports both <slug>.localhost and <slug>.domain.tld)
      const hostWithoutPort = (effectiveHost.split(':')[0] ?? '').toLowerCase();
      const parts = hostWithoutPort.split('.');
      if ((parts.length > 2 || (parts.length === 2 && parts[1] === 'localhost')) && parts[0]) {
        identifier = parts[0];
      }
    }

    if (!identifier) {
      throw new BadRequestException('Tenant identifier or subdomain is required');
    }

    return this.brandingService.getPublicLoginBranding(identifier);
  }

  @Get('assets/:fileName')
  @RateLimit({ max: 200, ttlMs: 60000 })
  async getAsset(
    @Param('fileName') fileName: string,
    @Query('tenantId') tenantId: string,
    @Query('expiresAt') expiresAtStr: string,
    @Query('signature') signature: string,
    @Res() res: Response,
  ) {
    if (!tenantId || !expiresAtStr || !signature) {
      throw new BadRequestException('Missing signed URL parameters');
    }

    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const safeFileNameRegex = /^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i;

    if (!uuidRegex.test(tenantId)) {
      throw new BadRequestException('Invalid tenant ID format in signed asset request');
    }
    if (!safeFileNameRegex.test(fileName)) {
      throw new BadRequestException('Invalid asset file name format');
    }

    const expiresAt = parseInt(expiresAtStr, 10);
    const { buffer, mimeType } = await this.brandingService.serveSignedFileAsync(
      tenantId,
      fileName,
      expiresAt,
      signature,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Cache-Control', 'public, max-age=3600, immutable');
    return res.send(buffer);
  }

  // ============================================================================
  // AUTHENTICATED ENDPOINTS (Guards applied)
  // ============================================================================

  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, BrandingPermissionGuard)
  @RequireBrandingPermission('read')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async getTenantBranding(@Req() req: RequestWithPrincipal) {
    return this.brandingService.getBranding(req.user!.tenantId);
  }

  @Put()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, BrandingPermissionGuard)
  @RequireBrandingPermission('manage')
  @RateLimit({ max: 30, ttlMs: 60000 })
  async updateTenantBranding(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const dto = UpdateBrandingSchema.parse(body);
    return this.brandingService.updateBranding(req.user!.tenantId, dto, req.user!.userId);
  }

  @Post('upload/logo')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, BrandingPermissionGuard)
  @RequireBrandingPermission('manage')
  @RateLimit({ max: 20, ttlMs: 60000 })
  async uploadLogo(
    @Req() req: RequestWithPrincipal,
    @Body() body: Record<string, unknown> | Buffer,
  ) {
    let buffer: Buffer;
    if (Buffer.isBuffer(body)) {
      buffer = body;
    } else if (body && typeof body['file'] === 'string') {
      // Base64 payload support
      const base64Data = body['file'].replace(/^data:image\/\w+;base64,/, '');
      buffer = Buffer.from(base64Data, 'base64');
    } else {
      throw new BadRequestException(
        'Upload file payload missing. Provide binary body or base64 file string.',
      );
    }

    return this.brandingService.uploadLogo(req.user!.tenantId, buffer, req.user!.userId);
  }

  @Post('upload/favicon')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, BrandingPermissionGuard)
  @RequireBrandingPermission('manage')
  @RateLimit({ max: 20, ttlMs: 60000 })
  async uploadFavicon(
    @Req() req: RequestWithPrincipal,
    @Body() body: Record<string, unknown> | Buffer,
  ) {
    let buffer: Buffer;
    if (Buffer.isBuffer(body)) {
      buffer = body;
    } else if (body && typeof body['file'] === 'string') {
      const base64Data = body['file'].replace(/^data:image\/\w+;base64,/, '');
      buffer = Buffer.from(base64Data, 'base64');
    } else {
      throw new BadRequestException(
        'Upload file payload missing. Provide binary body or base64 file string.',
      );
    }

    return this.brandingService.uploadFavicon(req.user!.tenantId, buffer, req.user!.userId);
  }
}
