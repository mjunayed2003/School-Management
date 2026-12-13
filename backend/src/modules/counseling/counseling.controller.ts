import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  CounselingPermissionGuard,
  RequireCounselingPermission,
} from './guards/counseling-permission.guard.js';
import { CounselingService } from './services/counseling.service.js';
import {
  breakGlassRequestSchema,
  createCounselingSessionSchema,
  getCounselingSessionQuerySchema,
  queryCounselingSessionsSchema,
  updateCounselingSessionSchema,
} from './dto/counseling.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('counseling')
@UseGuards(JwtAuthGuard, TenantAuthGuard, CounselingPermissionGuard)
export class CounselingController {
  constructor(
    @Inject(CounselingService)
    private readonly counselingService: CounselingService,
  ) {}

  /**
   * Records a new counseling session. Encrypted at rest.
   */
  @Post('sessions')
  @RequireCounselingPermission('counseling.write')
  async createSession(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = createCounselingSessionSchema.parse(body);
    return this.counselingService.createSession(tenantId, dto, principal);
  }

  /**
   * Lists counseling sessions.
   */
  @Get('sessions')
  @RequireCounselingPermission('counseling.read')
  async listSessions(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const validatedQuery = queryCounselingSessionsSchema.parse(query);
    return this.counselingService.listSessions(tenantId, validatedQuery, principal, {
      ipAddress: req.ip || req.socket.remoteAddress,
      userAgent: req.headers['user-agent'],
    });
  }

  /**
   * Requests time-limited emergency break-glass access to a student's counseling records.
   * Restricted to Principal / Vice Principal / Leadership with written justification.
   */
  @Post('break-glass')
  @RequireCounselingPermission('counseling.breakglass')
  async requestBreakGlass(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = breakGlassRequestSchema.parse(body);
    return this.counselingService.requestBreakGlass(tenantId, dto, principal);
  }

  /**
   * Early revoke of active break-glass emergency access.
   */
  @Post('break-glass/:id/revoke')
  @RequireCounselingPermission('counseling.breakglass')
  async revokeBreakGlass(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    return this.counselingService.revokeBreakGlass(tenantId, id, principal);
  }

  /**
   * Retrieves a single counseling session.
   * Access is logged in dedicated welfare access logs.
   * Principals require active break-glass authorization.
   */
  @Get('sessions/:id')
  @RequireCounselingPermission('counseling.read')
  async getSessionById(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const { reasonCode } = getCounselingSessionQuerySchema.parse(query);
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.counselingService.getSessionById(tenantId, id, principal, {
      reasonCode,
      ipAddress: ip,
      userAgent,
    });
  }

  /**
   * Updates an existing counseling session.
   */
  @Put('sessions/:id')
  @RequireCounselingPermission('counseling.write')
  async updateSession(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = updateCounselingSessionSchema.parse(body);
    return this.counselingService.updateSession(tenantId, id, dto, principal);
  }

  /**
   * Soft deletes a counseling session.
   */
  @Delete('sessions/:id')
  @RequireCounselingPermission('counseling.write')
  async deleteSession(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    return this.counselingService.deleteSession(tenantId, id, principal);
  }
}
