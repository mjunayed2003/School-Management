import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Ip,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { RateLimit } from '../../../core/security/rate-limiter.guard.js';
import { submitApplicationSchema } from '../dto/submit-application.dto.js';
import { TenantApplicationsService } from '../services/tenant-applications.service.js';

@Controller(['public/v1', 'api/v1/public/v1'])
export class TenantApplicationsPublicController {
  constructor(
    @Inject(TenantApplicationsService)
    private readonly service: TenantApplicationsService,
  ) {}

  /**
   * Public submission of a prospective institution application.
   * Strictly allowlisted, anti-bot protected, rate-limited per IP.
   */
  @Post('tenant-applications')
  @HttpCode(HttpStatus.OK)
  @RateLimit({ max: 5, ttlMs: 60000 }) // Stricter rate limit on public submissions
  async submitApplication(@Body() rawBody: unknown, @Ip() ipAddress: string, @Req() req: Request) {
    const parseResult = submitApplicationSchema.safeParse(rawBody);
    if (!parseResult.success) {
      const issueMessages = parseResult.error.issues
        .map((iss) => `${iss.path.join('.')}: ${iss.message}`)
        .join('; ');
      throw new BadRequestException(`Validation failed: ${issueMessages}`);
    }

    const clientIp = ipAddress || req.ip || req.socket.remoteAddress || '127.0.0.1';
    return this.service.submitApplication(parseResult.data, clientIp);
  }

  /**
   * Public read-only list of active subscription plans and pricing.
   * Single source of truth directly from the database plans table.
   */
  @Get('plans')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async getPlans(@Res({ passthrough: true }) res: Response) {
    res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    return this.service.getPublicPlans();
  }
}
