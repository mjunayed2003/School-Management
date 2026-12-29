import {
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { DeviceAdmsService } from './services/device-adms.service.js';

/**
 * ZKTeco ADMS / iClock Cloud Push Protocol Controller.
 * Mounted at root `/iclock/*` (excluded from `/api/v1` global prefix) because ZKTeco
 * firmware hardcodes `/iclock/cdata`, `/iclock/getrequest`, and `/iclock/devicecmd`.
 *
 * Security:
 * - Tenant is resolved strictly from the validated subdomain Host header.
 * - Device Serial Number (SN) is verified as ACTIVE inside that tenant's PostgreSQL RLS context.
 * - Biometric templates are strictly rejected; only ATTLOG attendance punches are ingested.
 */
@Controller('iclock')
export class AdmsController {
  constructor(
    @Inject(DeviceAdmsService)
    private readonly admsService: DeviceAdmsService,
  ) {}

  @Get('cdata')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async handshake(
    @Req() req: Request,
    @Query('SN') sn?: string,
    @Query('pushver') pushver?: string,
  ): Promise<string> {
    const host = req.get('host') || req.headers.host;
    return this.admsService.handleHandshake(host, sn, pushver);
  }

  @Post('cdata')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async pushData(
    @Req() req: Request,
    @Query('SN') sn?: string,
    @Query('table') table?: string,
  ): Promise<string> {
    const host = req.get('host') || req.headers.host;
    const rawBody = typeof req.body === 'string' ? req.body : '';
    return this.admsService.handlePushData(host, sn, table, rawBody);
  }

  @Get('getrequest')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async getRequest(@Req() req: Request, @Query('SN') sn?: string): Promise<string> {
    const host = req.get('host') || req.headers.host;
    return this.admsService.pullPendingCommands(host, sn);
  }

  @Post('devicecmd')
  @HttpCode(HttpStatus.OK)
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async deviceCommandAck(@Req() req: Request, @Query('SN') sn?: string): Promise<string> {
    const host = req.get('host') || req.headers.host;
    const rawBody = typeof req.body === 'string' ? req.body : '';
    return this.admsService.acknowledgeCommands(host, sn, rawBody);
  }

  @Get('ping')
  @Header('Content-Type', 'text/plain; charset=utf-8')
  async ping(@Req() req: Request, @Query('SN') sn?: string): Promise<string> {
    const host = req.get('host') || req.headers.host;
    await this.admsService.resolveActiveAdmsDevice(host, sn);
    return 'OK';
  }
}
