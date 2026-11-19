import { Controller, Get, Headers, Param, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CmsPublicService } from './services/cms-public.service.js';

@Controller('cms/public')
export class CmsPublicController {
  constructor(private readonly publicService: CmsPublicService) {}

  @Get('site')
  async getSiteMetadata(@Headers('host') hostHeader?: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.getPublicSiteMetadata(tenantId);
  }

  @Get('pages/:slug')
  async getPage(@Headers('host') hostHeader: string | undefined, @Param('slug') slug: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.getPublicPageBySlug(tenantId, slug);
  }

  @Get('news')
  async listNews(
    @Headers('host') hostHeader: string | undefined,
    @Query('category') category?: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.listPublicNews(tenantId, category);
  }

  @Get('news/:slug')
  async getNewsArticle(
    @Headers('host') hostHeader: string | undefined,
    @Param('slug') slug: string,
  ) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.getPublicNewsBySlug(tenantId, slug);
  }

  @Get('notices')
  async listNotices(@Headers('host') hostHeader?: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.listPublicNotices(tenantId);
  }

  @Get('gallery')
  async listGallery(@Headers('host') hostHeader?: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.listPublicGallery(tenantId);
  }

  @Get('staff')
  async listStaffDirectory(@Headers('host') hostHeader?: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.listPublicStaff(tenantId);
  }

  @Get('admissions')
  async getAdmissionInfo(@Headers('host') hostHeader?: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    return this.publicService.getPublicAdmissionInfo(tenantId);
  }

  @Get('contact')
  async getContactInfo(@Headers('host') hostHeader?: string) {
    const tenantId = await this.publicService.resolveTenantIdFromHost(hostHeader);
    const site = await this.publicService.getPublicSiteMetadata(tenantId);
    return site.contact;
  }

  @Get('sitemap.xml')
  async getSitemap(@Headers('host') hostHeader: string | undefined, @Res() res: Response) {
    const host = hostHeader || 'localhost:3000';
    const tenantId = await this.publicService.resolveTenantIdFromHost(host);
    const xml = await this.publicService.generateSitemapXml(tenantId, host);
    res.setHeader('Content-Type', 'application/xml');
    res.send(xml);
  }
}
