import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AssetsPermissionGuard, RequireAssetPermission } from './guards/assets-permission.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { AssetCategoryService } from './services/asset-category.service.js';
import { AssetRegistryService } from './services/asset-registry.service.js';
import { AssetAssignmentService } from './services/asset-assignment.service.js';
import { AssetVerificationService } from './services/asset-verification.service.js';
import { AssetDepreciationService } from './services/asset-depreciation.service.js';
import { AssetDisposalService } from './services/asset-disposal.service.js';
import { AssetMaintenanceService } from './services/asset-maintenance.service.js';
import { FacilityBookingService } from './services/facility-booking.service.js';
import { createAssetCategorySchema, updateAssetCategorySchema } from './dto/category.dto.js';
import {
  createAssetSchema,
  updateAssetSchema,
  assetQuerySchema,
  uploadAssetDocumentSchema,
} from './dto/asset.dto.js';
import { transferAssetSchema } from './dto/transfer.dto.js';
import {
  createVerificationSessionSchema,
  scanAssetVerificationSchema,
} from './dto/verification.dto.js';
import { runDepreciationJobSchema } from './dto/depreciation.dto.js';
import { requestAssetDisposalSchema, reviewAssetDisposalSchema } from './dto/disposal.dto.js';
import {
  createMaintenanceRequestSchema,
  updateMaintenanceWorkOrderSchema,
  createPreventiveScheduleSchema,
  maintenanceQuerySchema,
} from './dto/maintenance.dto.js';
import {
  createRoomBookingSchema,
  reviewRoomBookingSchema,
  bookingCalendarQuerySchema,
} from './dto/booking.dto.js';
import { AssetDisposalStatus } from '@prisma/client';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['assets', 'api/assets', 'api/v1/assets'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, AssetsPermissionGuard)
export class AssetsController {
  constructor(
    private readonly categoryService: AssetCategoryService,
    private readonly registryService: AssetRegistryService,
    private readonly assignmentService: AssetAssignmentService,
    private readonly verificationService: AssetVerificationService,
    private readonly depreciationService: AssetDepreciationService,
    private readonly disposalService: AssetDisposalService,
    private readonly maintenanceService: AssetMaintenanceService,
    private readonly bookingService: FacilityBookingService,
  ) {}

  // 1. Categories
  @Post('categories')
  @RequireAssetPermission('asset.manage')
  async createCategory(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createAssetCategorySchema.parse(body);
    return this.categoryService.createCategory(principal.tenantId, dto, principal);
  }

  @Get('categories')
  @RequireAssetPermission('asset.read')
  async listCategories(@Req() req: RequestWithPrincipal, @Query('isActive') isActive?: string) {
    const principal = req.user!;
    const active = isActive !== undefined ? isActive === 'true' : undefined;
    return this.categoryService.listCategories(principal.tenantId, active);
  }

  @Get('categories/:id')
  @RequireAssetPermission('asset.read')
  async getCategory(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.categoryService.getCategory(principal.tenantId, id);
  }

  @Put('categories/:id')
  @RequireAssetPermission('asset.manage')
  async updateCategory(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateAssetCategorySchema.parse(body);
    return this.categoryService.updateCategory(principal.tenantId, id, dto, principal);
  }

  // 2. Asset Master Register
  @Post()
  @RequireAssetPermission('asset.manage')
  async createAsset(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createAssetSchema.parse(body);
    return this.registryService.createAsset(principal.tenantId, dto, principal);
  }

  @Get()
  @RequireAssetPermission('asset.read')
  async listAssets(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = assetQuerySchema.parse(query);
    return this.registryService.listAssets(principal.tenantId, q, principal);
  }

  @Get('alerts/expiring')
  @RequireAssetPermission('asset.read')
  async getExpiringAssets(@Req() req: RequestWithPrincipal, @Query('days') days?: string) {
    const principal = req.user!;
    const daysAhead = days ? parseInt(days, 10) : 30;
    return this.registryService.getExpiringAssets(principal.tenantId, daysAhead);
  }

  @Put(':id')
  @RequireAssetPermission('asset.manage')
  async updateAsset(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateAssetSchema.parse(body);
    return this.registryService.updateAsset(principal.tenantId, id, dto, principal);
  }

  @Post(':id/documents')
  @RequireAssetPermission('asset.manage')
  async uploadDocument(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = uploadAssetDocumentSchema.parse(body);
    return this.registryService.uploadDocument(principal.tenantId, id, dto, principal);
  }

  // 3. Assignment & Transfer
  @Post(':id/transfer')
  @RequireAssetPermission('asset.manage')
  async transferAsset(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = transferAssetSchema.parse(body);
    return this.assignmentService.transferAsset(principal.tenantId, id, dto, principal);
  }

  @Get(':id/transfers')
  @RequireAssetPermission('asset.read')
  async getTransferHistory(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.assignmentService.getAssetTransferHistory(principal.tenantId, id);
  }

  // 4. Physical Verification (Stock-Take)
  @Get('verifications/sessions')
  @RequireAssetPermission('asset.read')
  async listVerificationSessions(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.verificationService.listSessions(principal.tenantId);
  }

  @Post('verifications/sessions')
  @RequireAssetPermission('asset.manage')
  async createVerificationSession(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createVerificationSessionSchema.parse(body);
    return this.verificationService.createSession(principal.tenantId, dto, principal);
  }

  @Post('verifications/sessions/:id/scan')
  @RequireAssetPermission('asset.manage')
  async scanAssetVerification(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = scanAssetVerificationSchema.parse(body);
    return this.verificationService.scanAsset(principal.tenantId, id, dto, principal);
  }

  @Post('verifications/sessions/:id/complete')
  @RequireAssetPermission('asset.manage')
  async completeVerificationSession(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.verificationService.completeSession(principal.tenantId, id, principal);
  }

  @Get('verifications/sessions/:id/discrepancies')
  @RequireAssetPermission('asset.read')
  async getDiscrepancyReport(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.verificationService.getDiscrepancyReport(principal.tenantId, id);
  }

  // 5. Depreciation
  @Post('depreciation/run')
  @RequireAssetPermission('asset.manage')
  async runDepreciationJob(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = runDepreciationJobSchema.parse(body);
    return this.depreciationService.runDepreciationJob(principal.tenantId, dto, principal);
  }

  @Get(':id/depreciation-history')
  @RequireAssetPermission('asset.read')
  async getDepreciationHistory(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.depreciationService.getAssetDepreciationHistory(principal.tenantId, id);
  }

  // 6. Disposal & Write-Off
  @Post(':id/disposal-request')
  @RequireAssetPermission('asset.manage')
  async requestDisposal(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = requestAssetDisposalSchema.parse(body);
    return this.disposalService.requestDisposal(principal.tenantId, id, dto, principal);
  }

  @Get('disposal-requests')
  @RequireAssetPermission('asset.read')
  async listDisposalRequests(
    @Req() req: RequestWithPrincipal,
    @Query('status') status?: AssetDisposalStatus,
  ) {
    const principal = req.user!;
    return this.disposalService.listDisposalRequests(principal.tenantId, status);
  }

  @Post('disposal-requests/:id/review')
  @RequireAssetPermission('asset.dispose')
  async reviewDisposal(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = reviewAssetDisposalSchema.parse(body);
    return this.disposalService.reviewDisposal(principal.tenantId, id, dto, principal);
  }

  // 7. Maintenance
  @Get('maintenance/requests')
  @RequireAssetPermission('asset.read')
  async listMaintenanceRequests(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = maintenanceQuerySchema.parse(query);
    return this.maintenanceService.listMaintenanceRequests(principal.tenantId, q);
  }

  @Post('maintenance/requests')
  @RequireAssetPermission('maintenance.request')
  async createMaintenanceRequest(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createMaintenanceRequestSchema.parse(body);
    return this.maintenanceService.createMaintenanceRequest(principal.tenantId, dto, principal);
  }

  @Put('maintenance/work-orders/:id')
  @RequireAssetPermission('maintenance.manage')
  async updateWorkOrder(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateMaintenanceWorkOrderSchema.parse(body);
    return this.maintenanceService.updateWorkOrder(principal.tenantId, id, dto, principal);
  }

  @Get('maintenance/preventive-schedules')
  @RequireAssetPermission('asset.read')
  async listPreventiveSchedules(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.maintenanceService.listPreventiveSchedules(principal.tenantId);
  }

  @Post('maintenance/preventive-schedules')
  @RequireAssetPermission('maintenance.manage')
  async createPreventiveSchedule(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createPreventiveScheduleSchema.parse(body);
    return this.maintenanceService.createPreventiveSchedule(principal.tenantId, dto, principal);
  }

  @Get('maintenance/preventive-reminders')
  @RequireAssetPermission('maintenance.manage')
  async getPreventiveReminders(@Req() req: RequestWithPrincipal, @Query('days') days?: string) {
    const principal = req.user!;
    const daysAhead = days ? parseInt(days, 10) : 14;
    return this.maintenanceService.getUpcomingPreventiveReminders(principal.tenantId, daysAhead);
  }

  // 8. Facility / Room Booking
  @Post('bookings')
  @RequireAssetPermission('booking.request')
  async createBooking(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createRoomBookingSchema.parse(body);
    const isApprovalRequired = !['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL', 'HEADMASTER'].includes(
      principal.role,
    );
    return this.bookingService.createBooking(
      principal.tenantId,
      dto,
      principal,
      isApprovalRequired,
    );
  }

  @Get('bookings/calendar')
  @RequireAssetPermission('asset.read')
  async getCalendarView(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = bookingCalendarQuerySchema.parse(query);
    return this.bookingService.getCalendarView(principal.tenantId, q);
  }

  @Post('bookings/:id/review')
  @RequireAssetPermission('booking.approve')
  async reviewBooking(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = reviewRoomBookingSchema.parse(body);
    return this.bookingService.reviewBooking(principal.tenantId, id, dto, principal);
  }

  // Must remain AFTER all static GET routes (categories, alerts/expiring, disposal-requests, maintenance/*, bookings/*)
  @Get(':id')
  @RequireAssetPermission('asset.read')
  async getAsset(@Req() req: RequestWithPrincipal, @Param('id', ParseUUIDPipe) id: string) {
    const principal = req.user!;
    return this.registryService.getAsset(principal.tenantId, id, principal);
  }
}
