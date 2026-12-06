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
import {
  RegisterDeviceDto,
  RevokeDeviceDto,
  RotateDeviceSecretDto,
} from './dto/register-device.dto.js';
import { DeactivateCardDto, EnrollCardDto, ReportLostCardDto } from './dto/card-enrollment.dto.js';
import { CreatePersonMappingDto } from './dto/person-mapping.dto.js';
import { ReviewAnomalyDto } from './dto/review-anomaly.dto.js';
import { IngestDeviceEventsBatchDto } from './dto/ingest-events.dto.js';
import { DeviceAnomalySeverity, DeviceAnomalyStatus } from './devices.types.js';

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
  async listDevices(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.registryService.listDevices(principal.tenantId);
  }

  @Post(':id/rotate-secret')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async rotateSecret(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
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
    @Param('id') id: string,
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
    @Param('id') id: string,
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
    @Param('id') id: string,
    @Body() dto: ReportLostCardDto,
  ) {
    const principal = req.user!;
    return this.cardService.reportLostCard(principal.tenantId, id, dto, principal);
  }

  @Get('cards/list')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.read')
  async listCards(
    @Req() req: RequestWithPrincipal,
    @Query('studentId') studentId?: string,
    @Query('teacherId') teacherId?: string,
    @Query('status') status?: string,
  ) {
    const principal = req.user!;
    const filter: { studentId?: string; teacherId?: string; status?: string } = {};
    if (studentId) filter.studentId = studentId;
    if (teacherId) filter.teacherId = teacherId;
    if (status) filter.status = status;
    return this.cardService.listCards(principal.tenantId, filter);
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
  async listMappings(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.mappingService.listMappings(principal.tenantId);
  }

  @Delete('mappings/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.manage')
  async deleteMapping(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    await this.mappingService.deleteMapping(principal.tenantId, id, principal);
    return { success: true };
  }

  // ==========================================================================
  // Event Anomalies & Review
  // ==========================================================================

  @Get('anomalies')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, DevicePermissionGuard)
  @RequireDevicePermission('device.events.review')
  async listAnomalies(
    @Req() req: RequestWithPrincipal,
    @Query('deviceId') deviceId?: string,
    @Query('status') status?: DeviceAnomalyStatus,
    @Query('severity') severity?: DeviceAnomalySeverity,
  ) {
    const principal = req.user!;
    const filter: {
      deviceId?: string;
      status?: DeviceAnomalyStatus;
      severity?: DeviceAnomalySeverity;
    } = {};
    if (deviceId) filter.deviceId = deviceId;
    if (status) filter.status = status;
    if (severity) filter.severity = severity;
    return this.anomalyService.listAnomalies(principal.tenantId, filter);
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
