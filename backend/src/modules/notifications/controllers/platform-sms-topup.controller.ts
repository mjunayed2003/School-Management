import {
  Body,
  Controller,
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
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { PlatformCorsGuard } from '../../platform/guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../../platform/guards/super-admin.guard.js';
import {
  type ApproveSmsTopupRequestDto,
  approveSmsTopupRequestSchema,
  type RejectSmsTopupRequestDto,
  rejectSmsTopupRequestSchema,
} from '../dto/notification.dto.js';
import { SmsTopupRequestService } from '../services/sms-topup-request.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

@Controller('platform/sms-topup-requests')
@UseGuards(PlatformCorsGuard, SuperAdminGuard)
export class PlatformSmsTopupController {
  constructor(
    @Inject(SmsTopupRequestService)
    private readonly topupRequestService: SmsTopupRequestService,
  ) {}

  @Get()
  @RateLimit({ ttlMs: 60000, max: 60 })
  async listRequests(
    @Req() req: RequestWithPrincipal,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('status') status?: string,
    @Query('paymentMethod') paymentMethod?: string,
    @Query('search') search?: string,
  ) {
    const actorId = req.user!.userId;
    return this.topupRequestService.listPlatformRequests(actorId, {
      page: parsePositiveInt(page, 1),
      limit: parsePositiveInt(limit, 20),
      ...(status ? { status } : {}),
      ...(paymentMethod ? { paymentMethod } : {}),
      ...(search ? { search } : {}),
    });
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ ttlMs: 60000, max: 30 })
  async approveRequest(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') requestId: string,
    @Body() body: unknown,
  ) {
    const actorId = req.user!.userId;
    const dto = approveSmsTopupRequestSchema.parse(body ?? {}) as ApproveSmsTopupRequestDto;
    return this.topupRequestService.approveRequest(actorId, ipAddress, requestId, dto.reviewNote);
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ ttlMs: 60000, max: 30 })
  async rejectRequest(
    @Req() req: RequestWithPrincipal,
    @Ip() ipAddress: string,
    @Param('id') requestId: string,
    @Body() body: unknown,
  ) {
    const actorId = req.user!.userId;
    const dto = rejectSmsTopupRequestSchema.parse(body ?? {}) as RejectSmsTopupRequestDto;
    return this.topupRequestService.rejectRequest(actorId, ipAddress, requestId, dto.reviewNote);
  }

  @Get(':id/proof')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async getProofUrl(@Req() req: RequestWithPrincipal, @Param('id') requestId: string) {
    const actorId = req.user!.userId;
    return this.topupRequestService.getPlatformProofUrl(actorId, requestId);
  }

  @Get(':id/proof/file')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async streamProof(
    @Req() req: RequestWithPrincipal,
    @Param('id') requestId: string,
    @Res() res: Response,
  ) {
    const actorId = req.user!.userId;
    const { buffer, mimeType } = await this.topupRequestService.getPlatformProofBuffer(
      actorId,
      requestId,
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(buffer);
  }
}
