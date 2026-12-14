import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import {
  type CreateSmsTopupRequestDto,
  createSmsTopupRequestSchema,
  type CreateTemplateDto,
  createTemplateSchema,
  type EstimateCostDto,
  estimateCostSchema,
  type OptOutDto,
  optOutSchema,
  type SendEmailDto,
  sendEmailSchema,
  type SendSmsDto,
  sendSmsSchema,
  type SendTemplatedSmsDto,
  sendTemplatedSmsSchema,
  type TopupWalletDto,
  topupWalletSchema,
} from '../dto/notification.dto.js';
import {
  NotificationPermissionGuard,
  RequireNotificationPermission,
} from '../guards/notification-permission.guard.js';
import { NotificationAbuseService } from '../services/notification-abuse.service.js';
import { NotificationTemplateService } from '../services/notification-template.service.js';
import { NotificationsService } from '../services/notifications.service.js';
import { SmsTopupRequestService } from '../services/sms-topup-request.service.js';
import { SmsWalletService } from '../services/sms-wallet.service.js';
import { estimateSmsCost } from '../utils/sms-segment.util.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

@Controller('notifications')
@UseGuards(JwtAuthGuard, TenantAuthGuard, NotificationPermissionGuard)
export class NotificationsController {
  constructor(
    @Inject(NotificationsService)
    private readonly notificationsService: NotificationsService,
    @Inject(SmsWalletService)
    private readonly walletService: SmsWalletService,
    @Inject(NotificationTemplateService)
    private readonly templateService: NotificationTemplateService,
    @Inject(NotificationAbuseService)
    private readonly abuseService: NotificationAbuseService,
    @Inject(SmsTopupRequestService)
    private readonly topupRequestService: SmsTopupRequestService,
  ) {}

  @Post('sms')
  @HttpCode(HttpStatus.OK)
  @RequireNotificationPermission('send')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async sendSms(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = sendSmsSchema.parse(body) as SendSmsDto;
    return this.notificationsService.sendSms(principal.tenantId, dto, principal);
  }

  @Post('sms/templated')
  @HttpCode(HttpStatus.OK)
  @RequireNotificationPermission('send')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async sendTemplatedSms(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = sendTemplatedSmsSchema.parse(body) as SendTemplatedSmsDto;
    return this.notificationsService.sendTemplatedSms(principal.tenantId, dto, principal);
  }

  @Post('email')
  @HttpCode(HttpStatus.OK)
  @RequireNotificationPermission('send')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async sendEmail(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = sendEmailSchema.parse(body) as SendEmailDto;
    return this.notificationsService.sendEmail(principal.tenantId, dto, principal);
  }

  @Post('estimate')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ ttlMs: 60000, max: 100 })
  estimateCost(@Body() body: unknown) {
    const dto = estimateCostSchema.parse(body) as EstimateCostDto;
    return estimateSmsCost(dto.text, dto.isMasking);
  }

  // ============================================================================
  // TEMPLATES
  // ============================================================================

  @Post('templates')
  @HttpCode(HttpStatus.CREATED)
  @RequireNotificationPermission('send')
  async createTemplate(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createTemplateSchema.parse(body) as CreateTemplateDto;
    return this.templateService.createTemplate(principal.tenantId, dto, principal);
  }

  @Get('templates')
  @RequireNotificationPermission('read')
  async listTemplates(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.templateService.listTemplates(principal.tenantId);
  }

  @Get('logs')
  @RequireNotificationPermission('read')
  async listLogs(@Req() req: RequestWithPrincipal, @Query('limit') limit?: string) {
    const principal = req.user!;
    return this.notificationsService.listDeliveryLogs(
      principal.tenantId,
      parsePositiveInt(limit, 50),
    );
  }

  @Get('templates/:code')
  @RequireNotificationPermission('read')
  async getTemplate(
    @Req() req: RequestWithPrincipal,
    @Param('code') code: string,
    @Query('language') language?: string,
  ) {
    const principal = req.user!;
    return this.templateService.getTemplate(principal.tenantId, code, language ?? 'bn');
  }

  // ============================================================================
  // PREPAID WALLET & LEDGER
  // ============================================================================

  @Get('wallet')
  @RequireNotificationPermission('wallet')
  async getWallet(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.walletService.getOrCreateWallet(principal.tenantId);
  }

  @Post('wallet/topup')
  @HttpCode(HttpStatus.OK)
  @RequireNotificationPermission('wallet')
  async topupWallet(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const isSuperAdmin =
      (principal.role ?? '').toUpperCase() === 'SUPER_ADMIN' &&
      String(principal.userType ?? '').toLowerCase() === 'super_admin';
    if (!isSuperAdmin) {
      throw new ForbiddenException(
        'Direct wallet top-up is restricted to platform Super Admin. Please submit a manual top-up request instead.',
      );
    }
    const dto = topupWalletSchema.parse(body) as TopupWalletDto;
    return this.walletService.topupWallet(principal.tenantId, dto.amountPoisha, {
      idempotencyKey: dto.idempotencyKey,
      description: dto.description,
      ...(dto.referenceId ? { referenceId: dto.referenceId } : {}),
      principal,
    });
  }

  @Post('wallet/topup-requests')
  @HttpCode(HttpStatus.CREATED)
  @RequireNotificationPermission('wallet')
  @RateLimit({ ttlMs: 60000, max: 10 })
  async submitTopupRequest(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = createSmsTopupRequestSchema.parse(body) as CreateSmsTopupRequestDto;
    return this.topupRequestService.submitRequest(principal.tenantId, principal, dto, ipAddress);
  }

  @Get('wallet/topup-requests')
  @RequireNotificationPermission('wallet')
  async listTopupRequests(
    @Req() req: RequestWithPrincipal,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
  ) {
    const principal = req.user!;
    return this.topupRequestService.listTenantRequests(principal.tenantId, {
      page: parsePositiveInt(page, 1),
      limit: parsePositiveInt(limit, 20),
      ...(status ? { status } : {}),
    });
  }

  @Get('wallet/topup-requests/:id/proof')
  @RequireNotificationPermission('wallet')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async getTopupProofUrl(@Req() req: RequestWithPrincipal, @Param('id') requestId: string) {
    const principal = req.user!;
    return this.topupRequestService.getTenantProofUrl(principal.tenantId, requestId);
  }

  @Get('wallet/topup-requests/:id/proof/file')
  @RequireNotificationPermission('wallet')
  @RateLimit({ ttlMs: 60000, max: 30 })
  async streamTopupProof(
    @Req() req: RequestWithPrincipal,
    @Param('id') requestId: string,
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const { buffer, mimeType } = await this.topupRequestService.getTenantProofBuffer(
      principal.tenantId,
      requestId,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  }

  @Get('wallet/ledger')
  @RequireNotificationPermission('wallet')
  async getWalletLedger(
    @Req() req: RequestWithPrincipal,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const principal = req.user!;
    return this.walletService.getLedgerHistory(principal.tenantId, {
      page: parsePositiveInt(page, 1),
      limit: parsePositiveInt(limit, 20),
    });
  }

  // ============================================================================
  // OPT-OUT SUPPRESSION MANAGEMENT
  // ============================================================================

  @Post('opt-out')
  @HttpCode(HttpStatus.OK)
  @RequireNotificationPermission('send')
  async addOptOut(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = optOutSchema.parse(body) as OptOutDto;
    await this.abuseService.addOptOut(principal.tenantId, dto.recipient, 'SMS', dto.reason);
    return { success: true, message: 'Recipient registered on opt-out suppression list' };
  }

  @Delete('opt-out/:recipient')
  @RequireNotificationPermission('wallet')
  async removeOptOut(@Req() req: RequestWithPrincipal, @Param('recipient') recipient: string) {
    const principal = req.user!;
    await this.abuseService.removeOptOut(principal.tenantId, recipient, 'SMS');
    return { success: true, message: 'Recipient removed from opt-out suppression list' };
  }
}
