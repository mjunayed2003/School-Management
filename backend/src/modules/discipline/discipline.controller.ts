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
  DisciplinePermissionGuard,
  RequireDisciplinePermission,
} from './guards/discipline-permission.guard.js';
import { DisciplineService } from './services/discipline.service.js';
import {
  createDisciplineIncidentSchema,
  getDisciplineDetailQuerySchema,
  queryDisciplineIncidentsSchema,
  updateDisciplineIncidentSchema,
} from './dto/discipline.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('discipline')
@UseGuards(JwtAuthGuard, TenantAuthGuard, DisciplinePermissionGuard)
export class DisciplineController {
  constructor(
    @Inject(DisciplineService)
    private readonly disciplineService: DisciplineService,
  ) {}

  /**
   * Records a new discipline incident.
   */
  @Post()
  @RequireDisciplinePermission('discipline.write')
  async createIncident(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = createDisciplineIncidentSchema.parse(body);
    return this.disciplineService.createIncident(tenantId, dto, principal);
  }

  /**
   * Lists discipline incidents with need-to-know visibility.
   */
  @Get()
  @RequireDisciplinePermission('discipline.read')
  async listIncidents(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const validatedQuery = queryDisciplineIncidentsSchema.parse(query);
    return this.disciplineService.listIncidents(tenantId, validatedQuery, principal);
  }

  /**
   * Retrieves an incident by ID. Access is logged in welfare access log.
   */
  @Get(':id')
  @RequireDisciplinePermission('discipline.read')
  async getIncidentById(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const { reasonCode } = getDisciplineDetailQuerySchema.parse(query);
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'];

    return this.disciplineService.getIncidentById(
      tenantId,
      id,
      principal,
      reasonCode,
      ip,
      userAgent,
    );
  }

  /**
   * Updates an incident record.
   */
  @Put(':id')
  @RequireDisciplinePermission('discipline.write')
  async updateIncident(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    const dto = updateDisciplineIncidentSchema.parse(body);
    return this.disciplineService.updateIncident(tenantId, id, dto, principal);
  }

  /**
   * Soft deletes an incident record.
   */
  @Delete(':id')
  @RequireDisciplinePermission('discipline.write')
  async deleteIncident(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    const tenantId = principal.tenantId;
    return this.disciplineService.softDeleteIncident(tenantId, id, principal);
  }
}
