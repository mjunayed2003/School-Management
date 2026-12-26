import {
  BadRequestException,
  Controller,
  Get,
  Headers,
  NotFoundException,
  Param,
  Query,
  Res,
} from '@nestjs/common';
import fs from 'node:fs';
import path from 'node:path';
import type { Response } from 'express';
import { CmsPublicService } from './services/cms-public.service.js';

const SAFE_CATEGORY_RE = /^[a-z0-9_-]{1,32}$/;
const SAFE_WEBP_FILENAME_RE = /^[a-f0-9]{32}-(thumb|medium|large)\.webp$/;

@Controller('cms/public')
export class CmsPublicController {
  constructor(private readonly publicService: CmsPublicService) {}

  private resolveEffectiveHost(xForwardedHost?: string, hostHeader?: string): string | undefined {
    const raw = (xForwardedHost || hostHeader || '').split(',')[0]?.trim();
    return raw || undefined;
  }

  @Get('site')
  async getSiteMetadata(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.getPublicSiteMetadata(tenantId);
  }

  @Get('pages/:slug')
  async getPage(
    @Headers('host') hostHeader: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Param('slug') slug: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.getPublicPageBySlug(tenantId, slug);
  }

  @Get('news')
  async listNews(
    @Headers('host') hostHeader: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Query('category') category?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.listPublicNews(tenantId, category);
  }

  @Get('news/:slug')
  async getNewsArticle(
    @Headers('host') hostHeader: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Param('slug') slug: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.getPublicNewsBySlug(tenantId, slug);
  }

  @Get('notices')
  async listNotices(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.listPublicNotices(tenantId);
  }

  @Get('gallery')
  async listGallery(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.listPublicGallery(tenantId);
  }

  @Get('staff')
  async listStaffDirectory(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.listPublicStaff(tenantId);
  }

  @Get('admissions')
  async getAdmissionInfo(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    return this.publicService.getPublicAdmissionInfo(tenantId);
  }

  @Get('contact')
  async getContactInfo(
    @Headers('host') hostHeader?: string,
    @Headers('x-forwarded-host') xForwardedHost?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    const site = await this.publicService.getPublicSiteMetadata(tenantId);
    return site.contact;
  }

  private serveTenantMediaFile(
    tenantId: string,
    category: string,
    fileName: string,
    res: Response,
  ) {
    if (!SAFE_CATEGORY_RE.test(category) || !SAFE_WEBP_FILENAME_RE.test(fileName)) {
      throw new BadRequestException('Invalid media path');
    }
    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    const tenantRoot = path.resolve(baseRoot, 'uploads', tenantId, 'cms');
    const resolvedFile = path.resolve(tenantRoot, category, fileName);

    if (!resolvedFile.startsWith(`${tenantRoot}${path.sep}`) || !fs.existsSync(resolvedFile)) {
      throw new NotFoundException('Media file not found');
    }

    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolvedFile);
  }

  @Get('media/:category/:fileName')
  async getPublicMedia(
    @Headers('host') hostHeader: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Param('category') category: string,
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    this.serveTenantMediaFile(tenantId, category, fileName, res);
  }

  @Get('uploads/:tenantId/cms/:category/:fileName')
  async getLegacyPublicUpload(
    @Headers('host') hostHeader: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Param('tenantId') requestedTenantId: string,
    @Param('category') category: string,
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(
      this.resolveEffectiveHost(xForwardedHost, hostHeader),
    );
    if (requestedTenantId !== tenantId) {
      throw new NotFoundException('Media file not found');
    }
    this.serveTenantMediaFile(tenantId, category, fileName, res);
  }

  @Get('sitemap.xml')
  async getSitemap(
    @Headers('host') hostHeader: string | undefined,
    @Headers('x-forwarded-host') xForwardedHost: string | undefined,
    @Res() res: Response,
  ) {
    const host = this.resolveEffectiveHost(xForwardedHost, hostHeader) || 'localhost:3000';
    const tenantId = await this.publicService.resolveTenantIdFromHost(host);
    const xml = await this.publicService.generateSitemapXml(tenantId, host);
    res.setHeader('Content-Type', 'application/xml');
    res.send(xml);
  }
}
