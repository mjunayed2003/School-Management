import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  bulkMarkStudentAttendanceSchema,
  bulkStaffAttendanceSchema,
  createHolidaySchema,
  createLeaveRequestSchema,
  dailyReportQuerySchema,
  generateQrTokenSchema,
  grantStaffLeaveSchema,
  grantStudentLeaveSchema,
  idCardScanAttendanceSchema,
  institutionAttendanceOverviewQuerySchema,
  markStudentDaySchema,
  monthlyReportQuerySchema,
  myStaffAttendanceQuerySchema,
  reviewLeaveRequestSchema,
  scanQrAttendanceSchema,
  sectionSummaryQuerySchema,
  staffAttendanceSchema,
  staffCalendarQuerySchema,
  staffRosterQuerySchema,
  staffSummaryQuerySchema,
  studentCalendarQuerySchema,
  studentPercentageQuerySchema,
  swapStaffDaySchema,
  swapStudentDaySchema,
  updateAttendanceSettingSchema,
  upsertSectionShiftSchema,
  upsertStaffScheduleSchema,
} from './dto/attendance.dto.js';
import {
  AttendancePermissionGuard,
  RequireAttendancePermission,
} from './guards/attendance-permission.guard.js';
import { AttendanceCalendarService } from './services/attendance-calendar.service.js';
import { AttendanceReportService } from './services/attendance-report.service.js';
import { StaffAttendanceService } from './services/staff-attendance.service.js';
import { StudentAttendanceService } from './services/student-attendance.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['attendance', 'api/attendance', 'api/v1/attendance'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, AttendancePermissionGuard)
export class AttendanceController {
  constructor(
    @Inject(StudentAttendanceService)
    private readonly studentAttendanceService: StudentAttendanceService,
    @Inject(StaffAttendanceService)
    private readonly staffAttendanceService: StaffAttendanceService,
    @Inject(AttendanceCalendarService)
    private readonly calendarService: AttendanceCalendarService,
    @Inject(AttendanceReportService)
    private readonly reportService: AttendanceReportService,
  ) {}

  // ============================================================================
  // STUDENT ATTENDANCE & QR
  // ============================================================================

  @Get('students/records')
  @RequireAttendancePermission('read')
  async getSectionAttendanceRecords(
    @Req() req: RequestWithPrincipal,
    @Query('sectionId') sectionId: string,
    @Query('date') date: string,
    @Query('period') period?: string,
  ) {
    const principal = req.user!;
    return this.studentAttendanceService.getSectionAttendanceRecords(
      principal.tenantId,
      sectionId,
      date,
      period ?? 'DAILY',
      principal,
    );
  }

  @Post('students/bulk')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 120 })
  async bulkMarkAttendance(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = bulkMarkStudentAttendanceSchema.parse(body);
    return this.studentAttendanceService.bulkMarkAttendance(principal.tenantId, dto, principal);
  }

  @Post('students/qr/generate')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async generateQrToken(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = generateQrTokenSchema.parse(body);
    return this.studentAttendanceService.generateSectionQrToken(
      principal.tenantId,
      dto.sectionId,
      dto.period ?? 'DAILY',
      principal,
    );
  }

  @Post('students/qr/scan')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 120 })
  async scanQrAttendance(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = scanQrAttendanceSchema.parse(body);
    return this.studentAttendanceService.scanQrAttendance(principal.tenantId, dto, principal);
  }

  @Post('students/id-card-scan')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 180 })
  async scanIdCardAttendance(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = idCardScanAttendanceSchema.parse(body);
    return this.studentAttendanceService.markAttendanceByIdCardScan(
      principal.tenantId,
      dto,
      principal,
    );
  }

  @Get('students/calendar')
  @RequireAttendancePermission('student.calendar.read')
  async getStudentCalendar(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = studentCalendarQuerySchema.parse(query);
    return this.studentAttendanceService.getStudentMonthlyCalendar(
      principal.tenantId,
      dto,
      principal,
    );
  }

  @Post('students/day')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 120 })
  async markStudentDay(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = markStudentDaySchema.parse(body);
    return this.studentAttendanceService.markStudentSingleDay(principal.tenantId, dto, principal);
  }

  @Post('students/leave-grant')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async grantStudentLeave(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = grantStudentLeaveSchema.parse(body);
    return this.studentAttendanceService.grantStudentLeaveRange(principal.tenantId, dto, principal);
  }

  @Post('students/swap-day')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async swapStudentDay(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = swapStudentDaySchema.parse(body);
    return this.studentAttendanceService.swapStudentDay(principal.tenantId, dto, principal);
  }

  // ============================================================================
  // STAFF ATTENDANCE & LEAVE WORKFLOW (PRINCIPAL-ONLY MANUAL MARKING)
  // ============================================================================

  @Get('staff/roster')
  @RequireAttendancePermission('staff.read')
  async getStaffRoster(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = staffRosterQuerySchema.parse(query);
    return this.staffAttendanceService.getStaffRosterForDate(principal.tenantId, dto, principal);
  }

  @Get('staff/summary')
  @RequireAttendancePermission('staff.read')
  async getStaffSummary(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = staffSummaryQuerySchema.parse(query);
    return this.staffAttendanceService.getStaffAttendanceSummary(
      principal.tenantId,
      dto,
      principal,
    );
  }

  @Get('staff/calendar')
  @RequireAttendancePermission('staff.read')
  async getStaffCalendar(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = staffCalendarQuerySchema.parse(query);
    return this.staffAttendanceService.getStaffCalendarForPrincipal(
      principal.tenantId,
      dto,
      principal,
    );
  }

  @Get('staff/me')
  @RequireAttendancePermission('staff.self.read')
  async getMyStaffAttendance(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = myStaffAttendanceQuerySchema.parse(query);
    return this.staffAttendanceService.getMyStaffAttendance(principal.tenantId, principal, dto);
  }

  @Post('staff')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('staff.mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async markStaffAttendance(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = staffAttendanceSchema.parse(body);
    return this.staffAttendanceService.markStaffAttendance(principal.tenantId, dto, principal);
  }

  @Post('staff/bulk')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('staff.mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async bulkMarkStaffAttendance(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = bulkStaffAttendanceSchema.parse(body);
    return this.staffAttendanceService.bulkMarkStaffAttendance(principal.tenantId, dto, principal);
  }

  @Post('staff/leave-grant')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('staff.mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async grantStaffLeave(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = grantStaffLeaveSchema.parse(body);
    return this.staffAttendanceService.grantStaffLeaveRange(principal.tenantId, dto, principal);
  }

  @Post('staff/swap-day')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('staff.mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async swapStaffDay(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = swapStaffDaySchema.parse(body);
    return this.staffAttendanceService.swapStaffDay(principal.tenantId, dto, principal);
  }

  @Get('staff/schedules')
  @RequireAttendancePermission('staff.read')
  async listStaffSchedules(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.staffAttendanceService.listStaffSchedules(principal.tenantId, principal);
  }

  @Put('staff/schedules')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('staff.mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async upsertStaffSchedule(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = upsertStaffScheduleSchema.parse(body);
    return this.staffAttendanceService.upsertStaffSchedule(principal.tenantId, dto, principal);
  }

  @Get('sections/schedules')
  @RequireAttendancePermission('read')
  async listSectionShiftSchedules(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.studentAttendanceService.listSectionShiftSchedules(principal.tenantId, principal);
  }

  @Put('sections/schedules')
  @HttpCode(HttpStatus.OK)
  @RequireAttendancePermission('mark')
  @RateLimit({ ttlMs: 60000, max: 60 })
  async upsertSectionShiftSchedule(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = upsertSectionShiftSchema.parse(body);
    return this.studentAttendanceService.upsertSectionShiftSchedule(
      principal.tenantId,
      dto,
      principal,
    );
  }

  @Get('staff/leave/balances')
  @RequireAttendancePermission('leave.request')
  async getStaffLeaveBalances(
    @Req() req: RequestWithPrincipal,
    @Query('teacherId') teacherId?: string,
    @Query('year') year?: string,
  ) {
    const principal = req.user!;
    const isAdmin =
      ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL'].includes(principal.role) ||
      principal.permissions?.includes('leave.approve') ||
      principal.permissions?.includes('staff.attendance.manage');
    if (teacherId && teacherId !== principal.userId && !isAdmin) {
      throw new ForbiddenException('You can only view leave balances for your own account');
    }
    const targetTeacherId = teacherId ?? principal.userId;
    const targetYear = year ? parseInt(year, 10) : new Date().getFullYear();
    return this.staffAttendanceService.getStaffLeaveBalances(
      principal.tenantId,
      targetTeacherId,
      targetYear,
    );
  }

  @Post('staff/leave/request')
  @HttpCode(HttpStatus.CREATED)
  @RequireAttendancePermission('leave.request')
  async requestLeave(
    @Req() req: RequestWithPrincipal,
    @Body() body: unknown,
    @Query('teacherId') teacherId?: string,
  ) {
    const principal = req.user!;
    const isAdmin =
      ['SUPER_ADMIN', 'ADMIN', 'PRINCIPAL'].includes(principal.role) ||
      principal.permissions?.includes('leave.approve') ||
      principal.permissions?.includes('staff.attendance.manage');
    if (teacherId && teacherId !== principal.userId && !isAdmin) {
      throw new ForbiddenException('You can only submit leave requests for your own account');
    }
    const targetTeacherId = teacherId ?? principal.userId;
    const dto = createLeaveRequestSchema.parse(body);
    return this.staffAttendanceService.requestLeave(
      principal.tenantId,
      targetTeacherId,
      dto,
      principal,
    );
  }

  @Get('staff/leave/requests')
  @RequireAttendancePermission('read')
  async listLeaveRequests(@Req() req: RequestWithPrincipal, @Query('status') status?: string) {
    const principal = req.user!;
    return this.staffAttendanceService.listLeaveRequests(principal.tenantId, status);
  }

  @Patch('staff/leave/requests/:id/review')
  @RequireAttendancePermission('leave.approve')
  async reviewLeaveRequest(
    @Req() req: RequestWithPrincipal,
    @Param('id') requestId: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = reviewLeaveRequestSchema.parse(body);
    return this.staffAttendanceService.reviewLeaveRequest(
      principal.tenantId,
      requestId,
      dto,
      principal,
    );
  }

  // ============================================================================
  // SETTINGS & HOLIDAY CALENDAR
  // ============================================================================

  @Get('settings')
  @RequireAttendancePermission('read')
  async getSettings(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.calendarService.getOrCreateSettings(principal.tenantId);
  }

  @Patch('settings')
  @RequireAttendancePermission('mark')
  async updateSettings(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = updateAttendanceSettingSchema.parse(body);
    return this.calendarService.updateSettings(principal.tenantId, dto, principal);
  }

  @Post('holidays')
  @HttpCode(HttpStatus.CREATED)
  @RequireAttendancePermission('mark')
  async createHoliday(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createHolidaySchema.parse(body);
    return this.calendarService.createHoliday(principal.tenantId, dto, principal);
  }

  @Get('holidays')
  @RequireAttendancePermission('read')
  async getHolidays(@Req() req: RequestWithPrincipal, @Query('year') year?: string) {
    const principal = req.user!;
    const targetYear = year ? parseInt(year, 10) : undefined;
    return this.calendarService.getHolidays(principal.tenantId, targetYear);
  }

  @Delete('holidays/:id')
  @RequireAttendancePermission('mark')
  async deleteHoliday(
    @Req() req: RequestWithPrincipal,
    @Param('id', ParseUUIDPipe) holidayId: string,
  ) {
    const principal = req.user!;
    return this.calendarService.deleteHoliday(principal.tenantId, holidayId, principal);
  }

  // ============================================================================
  // REPORTS
  // ============================================================================

  @Get('reports/overview')
  @RequireAttendancePermission('read')
  async getInstitutionOverview(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = institutionAttendanceOverviewQuerySchema.parse(query);
    return this.reportService.getInstitutionAttendanceOverview(principal.tenantId, dto);
  }

  @Get('reports/daily')
  @RequireAttendancePermission('read')
  async getDailyReport(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = dailyReportQuerySchema.parse(query);
    return this.reportService.getDailyReport(principal.tenantId, dto, principal);
  }

  @Get('reports/daily-by-class')
  @RequireAttendancePermission('read')
  async getDailyByClassReport(@Req() req: RequestWithPrincipal, @Query('date') date?: string) {
    const principal = req.user!;
    const targetDate =
      date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : new Date().toISOString().slice(0, 10);
    return this.reportService.getDailyByClassReport(principal.tenantId, targetDate);
  }

  @Get('reports/monthly')
  @RequireAttendancePermission('read')
  async getMonthlyReport(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = monthlyReportQuerySchema.parse(query);
    return this.reportService.getMonthlyReport(principal.tenantId, dto, principal);
  }

  @Get('reports/student')
  @RequireAttendancePermission('read')
  async getStudentPercentage(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = studentPercentageQuerySchema.parse(query);
    return this.reportService.getStudentAttendancePercentage(principal.tenantId, dto, principal);
  }

  @Get('reports/section')
  @RequireAttendancePermission('read')
  async getSectionSummary(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const dto = sectionSummaryQuerySchema.parse(query);
    return this.reportService.getSectionSummary(principal.tenantId, dto, principal);
  }
}
