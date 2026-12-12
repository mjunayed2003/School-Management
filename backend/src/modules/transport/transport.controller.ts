import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  RequireTransportPermission,
  TransportPermissionGuard,
} from './guards/transport-permission.guard.js';
import {
  TransportTrackerAuthGuard,
  type TrackerAuthenticatedRequest,
} from './guards/transport-tracker-auth.guard.js';
import { TransportFleetService } from './services/transport-fleet.service.js';
import { TransportTripService } from './services/transport-trip.service.js';
import { TransportTrackerService } from './services/transport-tracker.service.js';
import { TransportLiveTrackingService } from './services/transport-live-tracking.service.js';
import { TransportRetentionService } from './services/transport-retention.service.js';
import {
  CreateRouteDto,
  CreateStopDto,
  ListRoutesQueryDto,
  UpdateRouteDto,
  UpdateStopDto,
} from './dto/route.dto.js';
import { CreateVehicleDto, ListVehiclesQueryDto, UpdateVehicleDto } from './dto/vehicle.dto.js';
import {
  CreateTransportStaffDto,
  ListTransportStaffQueryDto,
  UpdateTransportStaffDto,
} from './dto/staff.dto.js';
import { AssignStudentTransportDto, ListStudentAssignmentsQueryDto } from './dto/assignment.dto.js';
import { CreateTripDto, ListTripsQueryDto, RecordAttendanceDto } from './dto/trip.dto.js';
import { GpsIngestBatchDto, RegisterTrackerDto } from './dto/tracker.dto.js';
import { UpdateTransportConfigDto } from './dto/config.dto.js';
import { serializeTransportPayload } from './transport-serializer.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('transport')
export class TransportController {
  constructor(
    private readonly fleetService: TransportFleetService,
    private readonly tripService: TransportTripService,
    private readonly trackerService: TransportTrackerService,
    private readonly liveTrackingService: TransportLiveTrackingService,
    private readonly retentionService: TransportRetentionService,
  ) {}

  // ==========================================================================
  // Routes & Stops
  // ==========================================================================

  @Post('routes')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async createRoute(@Req() req: RequestWithPrincipal, @Body() dto: CreateRouteDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.createRoute(principal.tenantId, dto, principal),
    );
  }

  @Put('routes/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async updateRoute(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateRouteDto,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.updateRoute(principal.tenantId, id, dto, principal),
    );
  }

  @Get('routes')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async listRoutes(@Req() req: RequestWithPrincipal, @Query() query: ListRoutesQueryDto) {
    const principal = req.user!;
    return serializeTransportPayload(await this.fleetService.listRoutes(principal.tenantId, query));
  }

  @Get('routes/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async getRoute(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeTransportPayload(await this.fleetService.getRoute(principal.tenantId, id));
  }

  @Post('routes/:routeId/stops')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async createStop(
    @Req() req: RequestWithPrincipal,
    @Param('routeId') routeId: string,
    @Body() dto: CreateStopDto,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.createStop(principal.tenantId, routeId, dto, principal),
    );
  }

  @Put('stops/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async updateStop(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateStopDto,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.updateStop(principal.tenantId, id, dto, principal),
    );
  }

  @Delete('stops/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async deleteStop(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.fleetService.deleteStop(principal.tenantId, id, principal);
  }

  // ==========================================================================
  // Vehicles & Maintenance Alerts
  // ==========================================================================

  @Post('vehicles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async createVehicle(@Req() req: RequestWithPrincipal, @Body() dto: CreateVehicleDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.createVehicle(principal.tenantId, dto, principal),
    );
  }

  @Put('vehicles/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async updateVehicle(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateVehicleDto,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.updateVehicle(principal.tenantId, id, dto, principal),
    );
  }

  @Get('vehicles')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async listVehicles(@Req() req: RequestWithPrincipal, @Query() query: ListVehiclesQueryDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.listVehicles(principal.tenantId, query),
    );
  }

  @Get('vehicles/alerts/documents')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async checkDocumentAlerts(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.checkVehicleDocumentAlerts(principal.tenantId),
    );
  }

  // ==========================================================================
  // Staff (Drivers & Helpers)
  // ==========================================================================

  @Post('staff')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async createStaff(@Req() req: RequestWithPrincipal, @Body() dto: CreateTransportStaffDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.createStaff(principal.tenantId, dto, principal),
    );
  }

  @Put('staff/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async updateStaff(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateTransportStaffDto,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.updateStaff(principal.tenantId, id, dto, principal),
    );
  }

  @Get('staff')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async listStaff(@Req() req: RequestWithPrincipal, @Query() query: ListTransportStaffQueryDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.listStaff(principal.tenantId, query, principal),
    );
  }

  @Get('staff/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async getStaff(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeTransportPayload(await this.fleetService.getStaff(principal.tenantId, id));
  }

  // ==========================================================================
  // Student Transport Assignments
  // ==========================================================================

  @Post('assignments')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async assignStudent(@Req() req: RequestWithPrincipal, @Body() dto: AssignStudentTransportDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.assignStudent(principal.tenantId, dto, principal),
    );
  }

  @Get('assignments')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async listAssignments(
    @Req() req: RequestWithPrincipal,
    @Query() query: ListStudentAssignmentsQueryDto,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.fleetService.listStudentAssignments(principal.tenantId, query, principal),
    );
  }

  // ==========================================================================
  // Trips & Boarding/Alighting Attendance
  // ==========================================================================

  @Post('trips')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async createTrip(@Req() req: RequestWithPrincipal, @Body() dto: CreateTripDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.tripService.createTrip(principal.tenantId, dto, principal),
    );
  }

  @Post('trips/:id/start')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.trip')
  async startTrip(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.tripService.startTrip(principal.tenantId, id, principal),
    );
  }

  @Post('trips/:id/complete')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.trip')
  async completeTrip(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.tripService.completeTrip(principal.tenantId, id, principal),
    );
  }

  @Get('trips')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async listTrips(@Req() req: RequestWithPrincipal, @Query() query: ListTripsQueryDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.tripService.listTrips(principal.tenantId, principal, query),
    );
  }

  @Get('trips/:id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async getTrip(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.tripService.getTrip(principal.tenantId, id, principal),
    );
  }

  @Post('attendance')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.trip')
  async recordAttendance(@Req() req: RequestWithPrincipal, @Body() dto: RecordAttendanceDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.tripService.recordAttendance(principal.tenantId, dto, principal),
    );
  }

  // ==========================================================================
  // GPS Ingestion (Hardware Trackers)
  // ==========================================================================

  @Post('trackers/ingest')
  @UseGuards(TransportTrackerAuthGuard)
  async ingestGpsPoints(
    @Req() req: TrackerAuthenticatedRequest,
    @Body() batchDto: GpsIngestBatchDto,
  ) {
    const tracker = req.tracker!;
    const tenantId = req.tenantId!;
    return this.trackerService.ingestGpsPoints(tenantId, tracker.id, batchDto);
  }

  @Post('trackers/register')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async registerTracker(@Req() req: RequestWithPrincipal, @Body() dto: RegisterTrackerDto) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.trackerService.registerTracker(principal.tenantId, dto, principal),
    );
  }

  @Post('trackers/:id/rotate-secret')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async rotateSecret(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.trackerService.rotateSecret(principal.tenantId, id, principal);
  }

  @Get('trackers')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async listTrackers(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeTransportPayload(await this.trackerService.listTrackers(principal.tenantId));
  }

  // ==========================================================================
  // Live Tracking (Privacy Enforced)
  // ==========================================================================

  @Get('tracking/child/:studentId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.track.child')
  async getChildLiveTracking(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.liveTrackingService.getChildLiveTracking(principal.tenantId, studentId, principal),
    );
  }

  @Get('tracking/fleet')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.track.fleet')
  async getFleetLiveTracking(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return serializeTransportPayload(
      await this.liveTrackingService.getFleetLiveTracking(principal.tenantId, principal),
    );
  }

  @Get('tracking/trail/:vehicleId')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async getHistoricalTrail(
    @Req() req: RequestWithPrincipal,
    @Param('vehicleId') vehicleId: string,
    @Query('startTime') startTimeStr: string,
    @Query('endTime') endTimeStr: string,
  ) {
    const principal = req.user!;
    const startTime = new Date(startTimeStr || Date.now() - 3600 * 1000);
    const endTime = new Date(endTimeStr || Date.now());
    return serializeTransportPayload(
      await this.retentionService.getHistoricalTrail(
        principal.tenantId,
        vehicleId,
        startTime,
        endTime,
        principal,
      ),
    );
  }

  @Post('retention/clean')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async cleanRetention(
    @Req() req: RequestWithPrincipal,
    @Query('retentionDays') retentionDays?: number,
  ) {
    const principal = req.user!;
    return this.retentionService.cleanOldTrails(
      principal.tenantId,
      retentionDays ? Number(retentionDays) : undefined,
    );
  }

  // ==========================================================================
  // Configuration
  // ==========================================================================

  @Get('config')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.read')
  async getConfig(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.fleetService.getConfig(principal.tenantId);
  }

  @Put('config')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, TransportPermissionGuard)
  @RequireTransportPermission('transport.manage')
  async updateConfig(@Req() req: RequestWithPrincipal, @Body() dto: UpdateTransportConfigDto) {
    const principal = req.user!;
    return this.fleetService.updateConfig(principal.tenantId, dto, principal);
  }
}
