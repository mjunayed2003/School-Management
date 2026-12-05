import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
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
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  NoticesPermissionGuard,
  RequireNoticePermission,
} from './guards/notices-permission.guard.js';
import { NoticesService } from './services/notices.service.js';
import { NoticeAttachmentsService } from './services/notice-attachments.service.js';
import {
  ApproveNoticeDto,
  CreateNoticeDto,
  EstimateNoticeSmsCostDto,
  QueryNoticesDto,
  UpdateNoticeDto,
  UploadNoticeAttachmentDto,
} from './dto/notices.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('notices')
export class NoticesController {
  constructor(
    @Inject(NoticesService)
    private readonly noticesService: NoticesService,
    @Inject(NoticeAttachmentsService)
    private readonly attachmentsService: NoticeAttachmentsService,
  ) {}

  // =========================================================================
  // Public Notice Board (No Authentication Required)
  // =========================================================================

  @Get('public')
  async listPublicNotices(
    @Query('tenantId') queryTenantId: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Query() query: QueryNoticesDto,
  ) {
    const tenantId = queryTenantId || headerTenantId;
    if (!tenantId) {
      throw new BadRequestException(
        'Tenant identification (query parameter tenantId or x-tenant-id header) is required',
      );
    }
    return this.noticesService.listPublicNotices(tenantId, query);
  }

  @Get('public/:id')
  async getPublicNoticeById(
    @Param('id') id: string,
    @Query('tenantId') queryTenantId: string,
    @Headers('x-tenant-id') headerTenantId: string,
  ) {
    const tenantId = queryTenantId || headerTenantId;
    if (!tenantId) {
      throw new BadRequestException(
        'Tenant identification (query parameter tenantId or x-tenant-id header) is required',
      );
    }
    return this.noticesService.getPublicNoticeById(tenantId, id);
  }

  // =========================================================================
  // Public Attachment Download via HMAC Signed URL
  // =========================================================================

  @Get('attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('attachmentId') attachmentId: string,
    @Query('tenantId') queryTenantId: string,
    @Headers('x-tenant-id') headerTenantId: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Res() res: Response,
  ) {
    const tenantId = queryTenantId || headerTenantId;
    if (!tenantId) {
      throw new BadRequestException(
        'Tenant identification (query parameter tenantId or x-tenant-id header) is required',
      );
    }
    const result = await this.attachmentsService.streamAttachment(tenantId, attachmentId, exp, sig);

    res.setHeader('Content-Type', result.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(result.fileName)}"`,
    );
    res.setHeader('Cache-Control', 'private, no-cache, no-store, must-revalidate');
    res.send(result.buffer);
  }

  // =========================================================================
  // Authenticated Notices Operations
  // =========================================================================

  @Post()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.publish')
  @HttpCode(HttpStatus.CREATED)
  async createNotice(@Req() req: RequestWithPrincipal, @Body() dto: CreateNoticeDto) {
    const principal = req.user!;
    return this.noticesService.createNotice(principal.tenantId, dto, principal);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.publish')
  async updateNotice(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateNoticeDto,
  ) {
    const principal = req.user!;
    return this.noticesService.updateNotice(principal.tenantId, id, dto, principal);
  }

  @Post(':id/approve')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.approve')
  async approveNotice(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: ApproveNoticeDto,
  ) {
    const principal = req.user!;
    return this.noticesService.approveNotice(principal.tenantId, id, dto, principal);
  }

  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.read')
  async listNotices(@Req() req: RequestWithPrincipal, @Query() query: QueryNoticesDto) {
    const principal = req.user!;
    return this.noticesService.listNotices(principal.tenantId, query, principal);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.read')
  async getNoticeById(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.noticesService.getNoticeById(principal.tenantId, id, principal);
  }

  @Post(':id/read')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.read')
  async recordReadReceipt(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string) || undefined;
    const userAgent = (req.headers['user-agent'] as string) || undefined;
    return this.noticesService.recordReadReceipt(principal.tenantId, id, principal, {
      ipAddress,
      userAgent,
    });
  }

  @Get(':id/read-receipts')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.read')
  async listReadReceipts(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.noticesService.listReadReceipts(principal.tenantId, id, principal);
  }

  @Get(':id/versions')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.read')
  async listNoticeVersions(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.noticesService.listNoticeVersions(principal.tenantId, id);
  }

  @Post(':id/attachments')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.publish')
  async uploadAttachment(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UploadNoticeAttachmentDto,
  ) {
    const principal = req.user!;
    return this.attachmentsService.uploadAttachment(principal.tenantId, id, dto, principal);
  }

  @Post('estimate-sms-cost')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, NoticesPermissionGuard)
  @RequireNoticePermission('notice.publish')
  async estimateSmsCost(@Req() req: RequestWithPrincipal, @Body() dto: EstimateNoticeSmsCostDto) {
    const principal = req.user!;
    return this.noticesService.estimateNoticeSmsCost(principal.tenantId, dto);
  }
}
