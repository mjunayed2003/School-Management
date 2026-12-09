import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { RealtimeNotificationsService, WebPushService } from '../../../core/realtime/index.js';
import { RateLimit } from '../../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

const pushSubscribeSchema = z
  .object({
    endpoint: z.string().url().startsWith('https://', 'Endpoint must use HTTPS'),
    keys: z
      .object({
        p256dh: z.string().min(10).max(512),
        auth: z.string().min(8).max(256),
      })
      .strict(),
  })
  .strict();

const pushUnsubscribeSchema = z
  .object({
    endpoint: z.string().url().optional(),
  })
  .strict();

const markReadSchema = z
  .object({
    notificationId: z.string().uuid().optional(),
  })
  .strict();

@Controller('notifications')
@UseGuards(JwtAuthGuard, TenantAuthGuard)
export class RealtimeNotificationsController {
  constructor(
    @Inject(RealtimeNotificationsService)
    private readonly realtimeService: RealtimeNotificationsService,
    @Inject(WebPushService)
    private readonly webPushService: WebPushService,
  ) {}

  @Get('realtime/feed')
  async getFeed(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.realtimeService.getUserFeed(principal.tenantId, principal.userId);
  }

  @Post('realtime/read')
  @HttpCode(HttpStatus.OK)
  async markRead(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = markReadSchema.parse(body ?? {});
    return this.realtimeService.markRead(principal.tenantId, principal.userId, dto.notificationId);
  }

  @Post('push/subscribe')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ ttlMs: 60000, max: 30 })
  async subscribePush(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = pushSubscribeSchema.parse(body);
    return this.webPushService.saveSubscription(principal.tenantId, principal.userId, {
      endpoint: dto.endpoint,
      keys: dto.keys,
      userAgent: req.headers['user-agent'],
    });
  }

  @Delete('push/unsubscribe')
  @HttpCode(HttpStatus.OK)
  async unsubscribePush(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = pushUnsubscribeSchema.parse(body ?? {});
    return this.webPushService.removeSubscription(
      principal.tenantId,
      principal.userId,
      dto.endpoint,
    );
  }

  @Post('realtime/test')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ ttlMs: 60000, max: 15 })
  async sendTestNotification(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.realtimeService.emitToUser(principal.tenantId, principal.userId, {
      title: 'Live Push Notification Active',
      titleBn: 'লাইভ পুশ নোটিফিকেশন চালু আছে',
      message: 'Real-time Socket.IO & Push Notifications are connected for your account.',
      messageBn: 'আপনার অ্যাকাউন্টে Socket.IO লাইভ ও পুশ নোটিফিকেশন সফলভাবে সংযুক্ত হয়েছে।',
      category: 'SYSTEM',
      href: '/dashboard',
    });
  }
}
