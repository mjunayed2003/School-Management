import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import fs from 'node:fs';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { DashboardOverviewQuerySchema } from './dto/dashboard-overview.dto.js';
import { RequestReportExportSchema } from './dto/export-report.dto.js';
import { ReportQuerySchema } from './dto/report-query.dto.js';
import { CreateSavedReportSchema, UpdateSavedReportSchema } from './dto/saved-report.dto.js';
import { CreateScheduledReportSchema } from './dto/schedule-report.dto.js';
import {
  ReportingPermissionGuard,
  RequireReportingPermission,
} from './guards/reporting-permission.guard.js';
import { REPORTING_PERMISSIONS } from './reporting.constants.js';
import type { DashboardRoleType } from './reporting.types.js';
import { DashboardAggregateService } from './services/dashboard-aggregate.service.js';
import { DatasetRegistryService } from './services/dataset-registry.service.js';
import { ReportBuilderService } from './services/report-builder.service.js';
import { ReportExportService } from './services/report-export.service.js';
import { ReportQueueService } from './services/report-queue.service.js';
import { SavedReportService } from './services/saved-report.service.js';
import { ScheduledReportService } from './services/scheduled-report.service.js';
import { StandardReportsService } from './services/standard-reports.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['reporting', 'api/v1/reporting'])
@UseGuards(JwtAuthGuard, ReportingPermissionGuard)
export class ReportingController {
  constructor(
    @Inject(DatasetRegistryService)
    private readonly datasetRegistry: DatasetRegistryService,
    @Inject(ReportBuilderService)
    private readonly reportBuilder: ReportBuilderService,
    @Inject(ReportExportService)
    private readonly exportService: ReportExportService,
    @Inject(ReportQueueService)
    private readonly queueService: ReportQueueService,
    @Inject(SavedReportService)
    private readonly savedReportService: SavedReportService,
    @Inject(ScheduledReportService)
    private readonly scheduledReportService: ScheduledReportService,
    @Inject(DashboardAggregateService)
    private readonly dashboardService: DashboardAggregateService,
    @Inject(StandardReportsService)
    private readonly standardReportsService: StandardReportsService,
  ) {}

  @Get('datasets')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  listDatasets() {
    return { datasets: this.datasetRegistry.listDatasets() };
  }

  @Post('query')
  @HttpCode(HttpStatus.OK)
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async queryDataset(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    const validated = ReportQuerySchema.parse(body);
    return this.reportBuilder.executeQuery(tenantId, validated, user);
  }

  @Post('export')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_EXPORT)
  async requestExport(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    const validated = RequestReportExportSchema.parse(body);
    return this.queueService.enqueueExport(tenantId, validated, user);
  }

  @Get('exports')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async listExports(@Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const exportsList = await this.exportService.listRecentExports(user.tenantId, user);
    return { exports: exportsList };
  }

  @Delete('exports/:exportId')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_EXPORT)
  async deleteExport(
    @Param('exportId', ParseUUIDPipe) exportId: string,
    @Req() req: RequestWithPrincipal,
  ) {
    const user = req.user!;
    return this.exportService.deleteExport(user.tenantId, exportId, user);
  }

  @Get('exports/:exportId/download')
  async downloadExport(
    @Param('exportId') exportId: string,
    @Query('tenantId') queryTenantId: string | undefined,
    @Query('token') token: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Query('inline') inline: string | undefined,
    @Res() res: Response,
    @Req() req: RequestWithPrincipal,
  ) {
    // Tenant ID is derived from query string (which is signed into the HMAC) or authenticated session
    const tenantId = queryTenantId || req.user?.tenantId;
    if (!tenantId) {
      res.status(HttpStatus.BAD_REQUEST).json({ error: 'Tenant ID required for download' });
      return;
    }

    const expEpoch = parseInt(exp, 10);
    const { filePath, buffer, fileName, mimeType } =
      await this.exportService.verifyAndGetExportFile(tenantId, exportId, token, expEpoch, sig);

    const disposition = inline === '1' || inline === 'true' ? 'inline' : 'attachment';
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${encodeURIComponent(fileName)}"`,
    );

    if (buffer) {
      res.send(buffer);
      return;
    }

    const stream = fs.createReadStream(filePath);
    stream.pipe(res);
  }

  @Get('saved')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async listSavedReports(@Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    const reports = await this.savedReportService.listSavedReports(tenantId, user);
    return { reports };
  }

  @Post('saved')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_BUILD)
  async createSavedReport(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    const validated = CreateSavedReportSchema.parse(body);
    return this.savedReportService.createSavedReport(tenantId, validated, user);
  }

  @Get('saved/:id')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async getSavedReport(@Param('id') id: string, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    return this.savedReportService.getSavedReportById(tenantId, id, user);
  }

  @Patch('saved/:id')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_BUILD)
  async updateSavedReport(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const user = req.user!;
    const tenantId = user.tenantId;
    const validated = UpdateSavedReportSchema.parse(body);
    return this.savedReportService.updateSavedReport(tenantId, id, validated, user);
  }

  @Delete('saved/:id')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_BUILD)
  async deleteSavedReport(@Param('id') id: string, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    return this.savedReportService.deleteSavedReport(tenantId, id, user);
  }

  @Get('schedules')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async listSchedules(@Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const schedules = await this.scheduledReportService.listSchedules(user.tenantId, user);
    return { schedules };
  }

  @Post('schedules')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_SCHEDULE)
  async createSchedule(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    const validated = CreateScheduledReportSchema.parse(body);
    return this.scheduledReportService.createSchedule(tenantId, validated, user);
  }

  @Delete('schedules/:id')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_SCHEDULE)
  async deleteSchedule(@Param('id', ParseUUIDPipe) id: string, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    return this.scheduledReportService.deleteSchedule(user.tenantId, id, user);
  }

  @Post('schedules/:id/run')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_SCHEDULE)
  async runSchedule(@Param('id') id: string, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const tenantId = user.tenantId;
    return this.scheduledReportService.executeScheduledDelivery(tenantId, id, user);
  }

  @Get('dashboard-overview')
  @UseGuards(JwtAuthGuard, TenantAuthGuard)
  @RateLimit({ ttlMs: 60000, max: 120 })
  async getDashboardOverview(@Query() query: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const validated = DashboardOverviewQuerySchema.parse(query ?? {});
    return this.dashboardService.getDashboardOverview(user.tenantId, user, validated);
  }

  @Get('dashboards/:role')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async getDashboard(
    @Param('role') role: string,
    @Query('branchId') branchId: string | undefined,
    @Query('refresh') refresh: string | undefined,
    @Req() req: RequestWithPrincipal,
  ) {
    const user = req.user!;
    const tenantId = user.tenantId;
    return this.dashboardService.getDashboardMetrics(
      tenantId,
      role.toUpperCase() as DashboardRoleType,
      user,
      branchId,
      refresh === '1' || refresh === 'true',
    );
  }

  @Get('standard/:reportName')
  @RequireReportingPermission(REPORTING_PERMISSIONS.REPORT_VIEW)
  async getStandardReport(
    @Param('reportName') reportName: string,
    @Query('branchId') branchId: string | undefined,
    @Req() req: RequestWithPrincipal,
  ) {
    const user = req.user!;
    const tenantId = user.tenantId;
    if (reportName === 'enrollment') {
      return this.standardReportsService.getEnrollmentStatistics(tenantId, user, branchId);
    }
    if (reportName === 'attendance') {
      return this.standardReportsService.getAttendanceSummary(tenantId, user, branchId);
    }
    if (reportName === 'fee-collection') {
      return this.standardReportsService.getFeeCollectionAging(tenantId, user, branchId);
    }
    if (reportName === 'results') {
      return this.standardReportsService.getResultsAnalysis(tenantId, user);
    }
    if (reportName === 'teacher-workload') {
      return this.standardReportsService.getTeacherWorkload(tenantId, user);
    }
    if (reportName === 'library-transport') {
      return this.standardReportsService.getLibraryAndTransportUsage(tenantId, user);
    }
    return this.standardReportsService.getEnrollmentStatistics(tenantId, user, branchId);
  }
}
