import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

interface AuthenticatedRequest extends Request {
  user: AuthenticatedPrincipal;
}
import { CreateGalleryAlbumDto, CreateGalleryItemDto } from './dto/gallery.dto.js';
import { CreateNewsDto, PublishNewsDto, UpdateNewsDto } from './dto/news.dto.js';
import { CreatePageDto, PublishPageDto, UpdatePageDto } from './dto/page.dto.js';
import { CreateStaffProfileDto, UpdateStaffProfileDto } from './dto/staff.dto.js';
import { UpdateAdmissionInfoDto } from './dto/admission.dto.js';
import { UpdateContactInfoDto } from './dto/contact.dto.js';
import { CreateCustomDomainDto } from './dto/custom-domain.dto.js';
import { UpdateSiteConfigDto } from './dto/site-config.dto.js';
import { CmsPermissionGuard, RequireCmsPermission } from './guards/cms-permission.guard.js';
import { CmsAdmissionService } from './services/cms-admission.service.js';
import { CmsContactService } from './services/cms-contact.service.js';
import { CmsDirectoryService } from './services/cms-directory.service.js';
import { CmsDomainService } from './services/cms-domain.service.js';
import { CmsMediaService } from './services/cms-media.service.js';
import { CmsNewsService } from './services/cms-news.service.js';
import { CmsPageService } from './services/cms-page.service.js';
import { CmsSiteConfigService } from './services/cms-site-config.service.js';

@Controller('cms')
@UseGuards(JwtAuthGuard, TenantAuthGuard, CmsPermissionGuard)
export class CmsController {
  constructor(
    private readonly pageService: CmsPageService,
    private readonly newsService: CmsNewsService,
    private readonly mediaService: CmsMediaService,
    private readonly directoryService: CmsDirectoryService,
    private readonly admissionService: CmsAdmissionService,
    private readonly contactService: CmsContactService,
    private readonly domainService: CmsDomainService,
    private readonly siteConfigService: CmsSiteConfigService,
  ) {}

  // =====================
  // WEBSITE TEMPLATES & SITE CONFIG
  // =====================

  @Get('templates')
  @RequireCmsPermission('cms.read')
  listTemplates() {
    return this.siteConfigService.getTemplateCatalog();
  }

  @Get('site-config')
  @RequireCmsPermission('cms.read')
  async getSiteConfig(@Req() req: AuthenticatedRequest) {
    return this.siteConfigService.getSiteConfig(req.user.tenantId);
  }

  @Put('site-config')
  @RequireCmsPermission('cms.edit')
  async updateSiteConfig(@Req() req: AuthenticatedRequest, @Body() dto: UpdateSiteConfigDto) {
    return this.siteConfigService.updateSiteConfig(req.user.tenantId, req.user.userId, dto);
  }

  // =====================
  // CMS PAGES
  // =====================

  @Get('pages')
  @RequireCmsPermission('cms.read')
  async listPages(@Req() req: AuthenticatedRequest) {
    return this.pageService.listPages(req.user.tenantId);
  }

  @Get('pages/:id')
  @RequireCmsPermission('cms.read')
  async getPageById(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.pageService.getPageById(req.user.tenantId, id);
  }

  @Post('pages')
  @RequireCmsPermission('cms.edit')
  async createPage(@Req() req: AuthenticatedRequest, @Body() dto: CreatePageDto) {
    return this.pageService.createPage(req.user.tenantId, req.user.userId, dto);
  }

  @Put('pages/:id')
  @RequireCmsPermission('cms.edit')
  async updatePage(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdatePageDto,
  ) {
    return this.pageService.updatePage(req.user.tenantId, id, req.user.userId, dto);
  }

  @Post('pages/:id/publish')
  @RequireCmsPermission('cms.publish')
  async publishPage(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: PublishPageDto,
  ) {
    return this.pageService.publishPage(req.user.tenantId, id, req.user.userId, dto);
  }

  @Get('pages/:id/versions')
  @RequireCmsPermission('cms.read')
  async getPageVersions(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.pageService.getPageVersions(req.user.tenantId, id);
  }

  @Delete('pages/:id')
  @RequireCmsPermission('cms.edit')
  async deletePage(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.pageService.deletePage(req.user.tenantId, id);
  }

  // =====================
  // CMS NEWS
  // =====================

  @Get('news')
  @RequireCmsPermission('cms.read')
  async listNews(@Req() req: AuthenticatedRequest, @Query('category') category?: string) {
    return this.newsService.listNews(req.user.tenantId, category);
  }

  @Post('news')
  @RequireCmsPermission('cms.edit')
  async createNews(@Req() req: AuthenticatedRequest, @Body() dto: CreateNewsDto) {
    return this.newsService.createNews(req.user.tenantId, req.user.userId, dto);
  }

  @Put('news/:id')
  @RequireCmsPermission('cms.edit')
  async updateNews(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateNewsDto,
  ) {
    return this.newsService.updateNews(req.user.tenantId, id, dto);
  }

  @Post('news/:id/publish')
  @RequireCmsPermission('cms.publish')
  async publishNews(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: PublishNewsDto,
  ) {
    return this.newsService.publishNews(req.user.tenantId, id, req.user.userId, dto);
  }

  @Delete('news/:id')
  @RequireCmsPermission('cms.edit')
  async deleteNews(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.newsService.deleteNews(req.user.tenantId, id);
  }

  // =====================
  // MEDIA & GALLERY
  // =====================

  @Post('media/upload')
  @RequireCmsPermission('cms.edit')
  @UseInterceptors(FileInterceptor('file'))
  async uploadMedia(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: { buffer?: Buffer } | undefined,
    @Query('category') category = 'general',
  ) {
    if (!file?.buffer) {
      throw new BadRequestException('Image file is required');
    }
    return this.mediaService.uploadMedia(file.buffer, req.user.tenantId, category);
  }

  @Get('gallery/albums')
  @RequireCmsPermission('cms.read')
  async listAlbums(@Req() req: AuthenticatedRequest) {
    return this.mediaService.listAlbums(req.user.tenantId);
  }

  @Post('gallery/albums')
  @RequireCmsPermission('cms.edit')
  async createAlbum(@Req() req: AuthenticatedRequest, @Body() dto: CreateGalleryAlbumDto) {
    return this.mediaService.createAlbum(req.user.tenantId, dto);
  }

  @Post('gallery/items')
  @RequireCmsPermission('cms.edit')
  async addGalleryItem(@Req() req: AuthenticatedRequest, @Body() dto: CreateGalleryItemDto) {
    return this.mediaService.addGalleryItem(req.user.tenantId, dto);
  }

  @Delete('gallery/albums/:id')
  @RequireCmsPermission('cms.edit')
  async deleteAlbum(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.mediaService.deleteAlbum(req.user.tenantId, id);
  }

  @Delete('gallery/items/:id')
  @RequireCmsPermission('cms.edit')
  async deleteGalleryItem(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.mediaService.deleteGalleryItem(req.user.tenantId, id);
  }

  // =====================
  // STAFF DIRECTORY
  // =====================

  @Get('staff')
  @RequireCmsPermission('cms.read')
  async listStaffProfiles(@Req() req: AuthenticatedRequest) {
    return this.directoryService.listProfiles(req.user.tenantId);
  }

  @Post('staff')
  @RequireCmsPermission('cms.edit')
  async createStaffProfile(@Req() req: AuthenticatedRequest, @Body() dto: CreateStaffProfileDto) {
    return this.directoryService.createProfile(req.user.tenantId, dto);
  }

  @Put('staff/:id')
  @RequireCmsPermission('cms.edit')
  async updateStaffProfile(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() dto: UpdateStaffProfileDto,
  ) {
    return this.directoryService.updateProfile(req.user.tenantId, id, dto);
  }

  @Delete('staff/:id')
  @RequireCmsPermission('cms.edit')
  async deleteStaffProfile(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.directoryService.deleteProfile(req.user.tenantId, id);
  }

  // =====================
  // ADMISSIONS & CONTACT
  // =====================

  @Get('admission-info')
  @RequireCmsPermission('cms.read')
  async getAdmissionInfo(@Req() req: AuthenticatedRequest) {
    return this.admissionService.getAdmissionInfo(req.user.tenantId);
  }

  @Put('admission-info')
  @RequireCmsPermission('cms.edit')
  async updateAdmissionInfo(@Req() req: AuthenticatedRequest, @Body() dto: UpdateAdmissionInfoDto) {
    return this.admissionService.updateAdmissionInfo(req.user.tenantId, dto);
  }

  @Get('contact-info')
  @RequireCmsPermission('cms.read')
  async getContactInfo(@Req() req: AuthenticatedRequest) {
    return this.contactService.getContactInfo(req.user.tenantId);
  }

  @Put('contact-info')
  @RequireCmsPermission('cms.edit')
  async updateContactInfo(@Req() req: AuthenticatedRequest, @Body() dto: UpdateContactInfoDto) {
    return this.contactService.updateContactInfo(req.user.tenantId, dto);
  }

  // =====================
  // CUSTOM DOMAINS
  // =====================

  @Get('domains')
  @RequireCmsPermission('cms.publish')
  async listDomains(@Req() req: AuthenticatedRequest) {
    return this.domainService.listDomains(req.user.tenantId);
  }

  @Post('domains')
  @RequireCmsPermission('cms.publish')
  async registerDomain(@Req() req: AuthenticatedRequest, @Body() dto: CreateCustomDomainDto) {
    return this.domainService.registerDomain(req.user.tenantId, dto.domain);
  }

  @Post('domains/:id/verify')
  @RequireCmsPermission('cms.publish')
  async verifyDomain(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.domainService.verifyDomainDns(req.user.tenantId, id);
  }

  @Delete('domains/:id')
  @RequireCmsPermission('cms.publish')
  async deleteDomain(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return this.domainService.deleteDomain(req.user.tenantId, id);
  }
}
