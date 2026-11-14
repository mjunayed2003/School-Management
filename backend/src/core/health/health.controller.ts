import { Controller, Get, HttpStatus, Inject, Res } from '@nestjs/common';
import type { Response } from 'express';
import { HealthService } from './health.service.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(HealthService) private readonly healthService: HealthService) {}

  @Get('live')
  getLive(): { status: string } {
    return this.healthService.getLiveness();
  }

  @Get('ready')
  async getReady(@Res({ passthrough: true }) res: Response): Promise<{ status: string }> {
    const readiness = await this.healthService.getReadiness();
    if (!readiness.isReady) {
      res.status(HttpStatus.SERVICE_UNAVAILABLE);
    }
    return { status: readiness.status };
  }
}
