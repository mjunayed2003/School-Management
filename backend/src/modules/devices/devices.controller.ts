import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  DevicePermissionGuard,
  RequireDevicePermission,
} from './guards/device-permission.guard.js';
import { DeviceAuthGuard, type DeviceAuthenticatedRequest } from './guards/device-auth.guard.js';
import { DeviceRegistryService } from './services/device-registry.service.js';
import { DeviceCardService } from './services/device-card.service.js';
import { DevicePersonMappingService } from './services/device-person-mapping.service.js';
import { DeviceAnomalyService } from './services/device-anomaly.service.js';
import { DeviceIngestService } from './services/device-ingest.service.js';
import { DeviceAdmsService } from './services/device-adms.service.js';
import {
  EnqueueDeleteUserCommandDto,
  EnqueueSyncUserCommandDto,
  ListDeviceCommandsQueryDto,
} from './dto/adms-command.dto.js';
import {
  RegisterDeviceDto,
  RevokeDeviceDto,
  RotateDeviceSecretDto,
} from './dto/register-device.dto.js';
import { DeactivateCardDto, EnrollCardDto, ReportLostCardDto } from './dto/card-enrollment.dto.js';
import { CreatePersonMappingDto } from './dto/person-mapping.dto.js';
import { ReviewAnomalyDto } from './dto/review-anomaly.dto.js';
import { IngestDeviceEventsBatchDto } from './dto/ingest-events.dto.js';
import {
  ListAnomaliesQueryDto,
  ListCardsQueryDto,
  ListDevicesQueryDto,
  ListMappingsQueryDto,
} from './dto/list-devices-query.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('devices')
export class DevicesController {
  constructor(
    private readonly registryService: DeviceRegistryService,
    private readonly cardService: DeviceCardService,
    private readonly mappingService: DevicePersonMappingService,
    private readonly anomalyService: DeviceAnomalyService,
    private readonly ingestService: DeviceIngestService,
    private readonly admsService: DeviceAdmsService,
  ) {}

  // ==========================================================================
  // Device Hardware Ingest Endpoint (HMAC-SHA256 authenticated)
  // ==========================================================================

  @Post('events')
  @HttpCode(HttpStatus.OK)
  @UseGuards(DeviceAuthGuard)
  async ingestEvents(
    @Req() req: DeviceAuthenticatedRequest,
    @Body() dto: IngestDeviceEventsBatchDto,
  ) {
    const tenantId = req.tenantId!;
    const device = req.device!;
    return this.ingestService.ingestBatch(tenantId, device, dto);
  }

  // ==========================================================================
  // Device Registry (Staff/Admin)
  // ==========================================================================

  @Post()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async registerDevice(@Req() req: RequestWithPrincipal, @Body() dto: RegisterDeviceDto) {
    const principal = req.user!;
    return this.registryService.registerDevice(principal.tenantId, dto, principal);
  }

  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.read')
  async listDevices(@Req() req: RequestWithPrincipal, @Query() query: ListDevicesQueryDto) {
    const principal = req.user!;
    return this.registryService.listDevices(principal.tenantId, query);
  }

  @Post(':id/rotate-secret')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async rotateSecret(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RotateDeviceSecretDto,
  ) {
    const principal = req.user!;
    return this.registryService.rotateSecret(principal.tenantId, id, dto, principal);
  }

  @Post(':id/revoke')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async revokeDevice(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevokeDeviceDto,
  ) {
    const principal = req.user!;
    return this.registryService.revokeDevice(principal.tenantId, id, dto, principal);
  }

  // ==========================================================================
  // RFID Card Enrollment
  // ==========================================================================

  @Post('cards/enroll')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async enrollCard(@Req() req: RequestWithPrincipal, @Body() dto: EnrollCardDto) {
    const principal = req.user!;
    return this.cardService.enrollCard(principal.tenantId, dto, principal);
  }

  @Post('cards/:id/deactivate')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async deactivateCard(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeactivateCardDto,
  ) {
    const principal = req.user!;
    return this.cardService.deactivateCard(principal.tenantId, id, dto, principal);
  }

  @Post('cards/:id/lost')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async reportLostCard(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReportLostCardDto,
  ) {
    const principal = req.user!;
    return this.cardService.reportLostCard(principal.tenantId, id, dto, principal);
  }

  @Get('cards/list')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.read')
  async listCards(@Req() req: RequestWithPrincipal, @Query() query: ListCardsQueryDto) {
    const principal = req.user!;
    return this.cardService.listCards(principal.tenantId, query);
  }

  // ==========================================================================
  // Device Person Mappings
  // ==========================================================================

  @Post('mappings')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async createMapping(@Req() req: RequestWithPrincipal, @Body() dto: CreatePersonMappingDto) {
    const principal = req.user!;
    return this.mappingService.createMapping(principal.tenantId, dto, principal);
  }

  @Get('mappings')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.read')
  async listMappings(@Req() req: RequestWithPrincipal, @Query() query: ListMappingsQueryDto) {
    const principal = req.user!;
    return this.mappingService.listMappings(principal.tenantId, query);
  }

  @Delete('mappings/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async deleteMapping(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    const removed = await this.mappingService.deleteMapping(principal.tenantId, id, principal);
    let queuedDeviceDeletes = 0;
    if (removed?.personId && /^[A-Za-z0-9_-]{1,24}$/.test(removed.personId)) {
      const queued = await this.admsService.enqueueDeleteUser(
        principal.tenantId,
        { personId: removed.personId },
        principal,
      );
      queuedDeviceDeletes = queued.queuedCount;
    }
    return { success: true, queuedDeviceDeletes };
  }

  // ==========================================================================
  // ZKTeco ADMS Remote Command Queue (2-Way Sync)
  // ==========================================================================

  @Get('commands')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.read')
  async listCommands(@Req() req: RequestWithPrincipal, @Query() query: ListDeviceCommandsQueryDto) {
    const principal = req.user!;
    return this.admsService.listCommands(principal.tenantId, query);
  }

  @Post('commands/sync-user')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async enqueueSyncUser(@Req() req: RequestWithPrincipal, @Body() dto: EnqueueSyncUserCommandDto) {
    const principal = req.user!;
    return this.admsService.enqueueSyncUser(principal.tenantId, dto, principal);
  }

  @Post('commands/delete-user')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async enqueueDeleteUser(
    @Req() req: RequestWithPrincipal,
    @Body() dto: EnqueueDeleteUserCommandDto,
  ) {
    const principal = req.user!;
    return this.admsService.enqueueDeleteUser(principal.tenantId, dto, principal);
  }

  @Post(':id/commands/sync-all-mappings')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async enqueueSyncAllMappings(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const principal = req.user!;
    return this.admsService.enqueueSyncAllMappingsToDevice(principal.tenantId, id, principal);
  }

  // ==========================================================================
  // Event Anomalies & Review
  // ==========================================================================

  @Get('anomalies')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.events.review')
  async listAnomalies(@Req() req: RequestWithPrincipal, @Query() query: ListAnomaliesQueryDto) {
    const principal = req.user!;
    return this.anomalyService.listAnomalies(principal.tenantId, query);
  }

  @Patch('anomalies/:id/review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.events.review')
  async reviewAnomaly(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewAnomalyDto,
  ) {
    const principal = req.user!;
    return this.anomalyService.reviewAnomaly(principal.tenantId, id, dto, principal);
  }

  // Must remain AFTER static GET routes (cards/list, mappings, anomalies)
  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.read')
  async getDevice(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    return this.registryService.getDevice(principal.tenantId, id);
  }
}
