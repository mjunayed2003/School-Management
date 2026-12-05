import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  MadrasaPermissionGuard,
  RequireMadrasaPermission,
} from './guards/madrasa-permission.guard.js';
import { MadrasaHifzService } from './services/madrasa-hifz.service.js';
import { HostelService } from './services/hostel.service.js';
import { MadrasaReportService } from './services/madrasa-report.service.js';
import {
  AllocateBedDto,
  ApproveOutpassDto,
  CheckoutVisitorLogDto,
  ConfirmOutpassGuardianDto,
  CreateHalaqaDto,
  CreateHostelBedDto,
  CreateHostelBuildingDto,
  CreateHostelIncidentDto,
  CreateHostelMealPlanDto,
  CreateHostelRoomDto,
  CreateOutpassRequestDto,
  CreateVisitorLogDto,
  EnrollHalaqaStudentDto,
  GateCheckOutpassDto,
  RecordDailyHifzDto,
  RecordHifzMilestoneDto,
  RecordMealAttendanceDto,
  RecordNightAttendanceDto,
  TransferBedDto,
  UpdateHalaqaDto,
  VacateBedDto,
} from './dto/madrasa.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['madrasa', 'api/v1/madrasa'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, MadrasaPermissionGuard)
export class MadrasaController {
  constructor(
    private readonly hifzService: MadrasaHifzService,
    private readonly hostelService: HostelService,
    private readonly reportService: MadrasaReportService,
  ) {}

  // =========================================================================
  // 1. Halaqa Management
  // =========================================================================

  @Post('halaqat')
  @RequireMadrasaPermission('madrasa.hifz.write')
  async createHalaqa(@Req() req: RequestWithPrincipal, @Body() dto: CreateHalaqaDto) {
    const principal = req.user!;
    return this.hifzService.createHalaqa(principal.tenantId, dto, principal);
  }

  @Put('halaqat/:id')
  @RequireMadrasaPermission('madrasa.hifz.write')
  async updateHalaqa(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateHalaqaDto,
  ) {
    const principal = req.user!;
    return this.hifzService.updateHalaqa(principal.tenantId, id, dto, principal);
  }

  @Get('halaqat')
  @RequireMadrasaPermission('madrasa.hifz.read')
  async listHalaqat(
    @Req() req: RequestWithPrincipal,
    @Query('ustadId') ustadId?: string,
    @Query('isActive') isActive?: string,
  ) {
    const principal = req.user!;
    const activeBool = isActive !== undefined ? isActive === 'true' : undefined;
    return this.hifzService.listHalaqat(
      principal.tenantId,
      { ustadId: ustadId ?? undefined, isActive: activeBool },
      principal,
    );
  }

  @Post('halaqat/enroll')
  @RequireMadrasaPermission('madrasa.hifz.write')
  async enrollStudent(@Req() req: RequestWithPrincipal, @Body() dto: EnrollHalaqaStudentDto) {
    const principal = req.user!;
    return this.hifzService.enrollStudent(principal.tenantId, dto, principal);
  }

  // =========================================================================
  // 2. Daily Hifz / Nazera Records & Dashboards
  // =========================================================================

  @Post('hifz/daily')
  @RequireMadrasaPermission('madrasa.hifz.write')
  async recordDailyHifz(@Req() req: RequestWithPrincipal, @Body() dto: RecordDailyHifzDto) {
    const principal = req.user!;
    return this.hifzService.recordDailyHifz(principal.tenantId, dto, principal);
  }

  @Get('hifz/daily')
  @RequireMadrasaPermission('madrasa.hifz.read')
  async listHifzRecords(
    @Req() req: RequestWithPrincipal,
    @Query('studentId') studentId?: string,
    @Query('halaqaId') halaqaId?: string,
    @Query('recordDate') recordDate?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const principal = req.user!;
    return this.hifzService.listHifzRecords(
      principal.tenantId,
      {
        studentId: studentId ?? undefined,
        halaqaId: halaqaId ?? undefined,
        recordDate: recordDate ?? undefined,
        page: page ? Number.parseInt(page, 10) : undefined,
        limit: limit ? Number.parseInt(limit, 10) : undefined,
      },
      principal,
    );
  }

  @Get('hifz/dashboard/student/:studentId')
  @RequireMadrasaPermission('madrasa.hifz.read')
  async getStudentDashboard(
    @Req() req: RequestWithPrincipal,
    @Param('studentId') studentId: string,
  ) {
    const principal = req.user!;
    return this.hifzService.getStudentHifzDashboard(principal.tenantId, studentId, principal);
  }

  @Get('hifz/dashboard/halaqa/:halaqaId')
  @RequireMadrasaPermission('madrasa.hifz.read')
  async getHalaqaDashboard(@Req() req: RequestWithPrincipal, @Param('halaqaId') halaqaId: string) {
    const principal = req.user!;
    return this.hifzService.getHalaqaProgressDashboard(principal.tenantId, halaqaId, principal);
  }

  @Post('hifz/milestones')
  @RequireMadrasaPermission('madrasa.hifz.write')
  async recordMilestone(@Req() req: RequestWithPrincipal, @Body() dto: RecordHifzMilestoneDto) {
    const principal = req.user!;
    return this.hifzService.recordMilestone(principal.tenantId, dto, principal);
  }

  @Get('hifz/sanad/:milestoneId/pdf')
  @RequireMadrasaPermission('madrasa.hifz.read')
  async downloadHifzSanadPdf(
    @Req() req: RequestWithPrincipal,
    @Param('milestoneId') milestoneId: string,
    @Query('studentId') studentId: string,
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const buffer = await this.reportService.generateHifzSanadPdf(
      principal.tenantId,
      studentId,
      milestoneId,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="sanad-hifz-${milestoneId}.pdf"`);
    res.send(buffer);
  }

  // =========================================================================
  // 3. Hostel Facilities & Bed Allocation
  // =========================================================================

  @Post('hostel/buildings')
  @RequireMadrasaPermission('hostel.manage')
  async createBuilding(@Req() req: RequestWithPrincipal, @Body() dto: CreateHostelBuildingDto) {
    const principal = req.user!;
    return this.hostelService.createBuilding(principal.tenantId, dto, principal);
  }

  @Get('hostel/buildings')
  @RequireMadrasaPermission('hostel.read')
  async listBuildings(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.hostelService.listBuildings(principal.tenantId);
  }

  @Post('hostel/rooms')
  @RequireMadrasaPermission('hostel.manage')
  async createRoom(@Req() req: RequestWithPrincipal, @Body() dto: CreateHostelRoomDto) {
    const principal = req.user!;
    return this.hostelService.createRoom(principal.tenantId, dto, principal);
  }

  @Post('hostel/beds')
  @RequireMadrasaPermission('hostel.manage')
  async createBed(@Req() req: RequestWithPrincipal, @Body() dto: CreateHostelBedDto) {
    const principal = req.user!;
    return this.hostelService.createBed(principal.tenantId, dto, principal);
  }

  @Post('hostel/allocations')
  @RequireMadrasaPermission('hostel.manage')
  async allocateBed(@Req() req: RequestWithPrincipal, @Body() dto: AllocateBedDto) {
    const principal = req.user!;
    return this.hostelService.allocateBed(principal.tenantId, dto, principal);
  }

  @Post('hostel/allocations/transfer')
  @RequireMadrasaPermission('hostel.manage')
  async transferBed(@Req() req: RequestWithPrincipal, @Body() dto: TransferBedDto) {
    const principal = req.user!;
    return this.hostelService.transferBed(principal.tenantId, dto, principal);
  }

  @Post('hostel/allocations/vacate')
  @RequireMadrasaPermission('hostel.manage')
  async vacateBed(@Req() req: RequestWithPrincipal, @Body() dto: VacateBedDto) {
    const principal = req.user!;
    return this.hostelService.vacateBed(principal.tenantId, dto, principal);
  }

  // =========================================================================
  // 4. Meal Plans & Attendance
  // =========================================================================

  @Post('hostel/meals/plans')
  @RequireMadrasaPermission('hostel.manage')
  async createMealPlan(@Req() req: RequestWithPrincipal, @Body() dto: CreateHostelMealPlanDto) {
    const principal = req.user!;
    return this.hostelService.createMealPlan(principal.tenantId, dto, principal);
  }

  @Post('hostel/meals/attendance')
  @RequireMadrasaPermission('hostel.manage')
  async recordMealAttendance(
    @Req() req: RequestWithPrincipal,
    @Body() dto: RecordMealAttendanceDto,
  ) {
    const principal = req.user!;
    return this.hostelService.recordMealAttendance(principal.tenantId, dto, principal);
  }

  // =========================================================================
  // 5. Guardian Visitor Log (Append-Only)
  // =========================================================================

  @Post('hostel/visitors')
  @RequireMadrasaPermission('hostel.visitor.log')
  async createVisitorLog(@Req() req: RequestWithPrincipal, @Body() dto: CreateVisitorLogDto) {
    const principal = req.user!;
    return this.hostelService.createVisitorLog(principal.tenantId, dto, principal);
  }

  @Post('hostel/visitors/:id/checkout')
  @RequireMadrasaPermission('hostel.visitor.log')
  async checkoutVisitorLog(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: CheckoutVisitorLogDto,
  ) {
    const principal = req.user!;
    return this.hostelService.checkoutVisitorLog(principal.tenantId, id, dto, principal);
  }

  @Get('hostel/visitors')
  @RequireMadrasaPermission('hostel.read')
  async listVisitorLogs(@Req() req: RequestWithPrincipal, @Query('studentId') studentId?: string) {
    const principal = req.user!;
    return this.hostelService.listVisitorLogs(
      principal.tenantId,
      { studentId: studentId ?? undefined },
      principal,
    );
  }

  // =========================================================================
  // 6. Outpass & Leave Workflow
  // =========================================================================

  @Post('hostel/outpass')
  @RequireMadrasaPermission('hostel.read')
  async createOutpass(@Req() req: RequestWithPrincipal, @Body() dto: CreateOutpassRequestDto) {
    const principal = req.user!;
    return this.hostelService.createOutpassRequest(principal.tenantId, dto, principal);
  }

  @Post('hostel/outpass/confirm')
  @RequireMadrasaPermission('hostel.read')
  async confirmOutpass(@Req() req: RequestWithPrincipal, @Body() dto: ConfirmOutpassGuardianDto) {
    const principal = req.user!;
    return this.hostelService.confirmOutpassByGuardian(principal.tenantId, dto, principal);
  }

  @Post('hostel/outpass/approve')
  @RequireMadrasaPermission('hostel.outpass.approve')
  async approveOutpass(@Req() req: RequestWithPrincipal, @Body() dto: ApproveOutpassDto) {
    const principal = req.user!;
    return this.hostelService.approveOutpass(principal.tenantId, dto, principal);
  }

  @Post('hostel/outpass/gate')
  @RequireMadrasaPermission('hostel.read')
  async gateCheckOutpass(@Req() req: RequestWithPrincipal, @Body() dto: GateCheckOutpassDto) {
    const principal = req.user!;
    return this.hostelService.gateCheckOutpass(principal.tenantId, dto, principal);
  }

  // =========================================================================
  // 7. Night Curfew & Incidents
  // =========================================================================

  @Post('hostel/night-attendance')
  @RequireMadrasaPermission('hostel.manage')
  async recordNightAttendance(
    @Req() req: RequestWithPrincipal,
    @Body() dto: RecordNightAttendanceDto,
  ) {
    const principal = req.user!;
    return this.hostelService.recordNightAttendance(principal.tenantId, dto, principal);
  }

  @Post('hostel/incidents')
  @RequireMadrasaPermission('hostel.manage')
  async createHostelIncident(
    @Req() req: RequestWithPrincipal,
    @Body() dto: CreateHostelIncidentDto,
  ) {
    const principal = req.user!;
    return this.hostelService.createHostelIncident(principal.tenantId, dto, principal);
  }
}
