import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  ReportingPermissionGuard,
  RequireReportingPermission,
} from '../reporting/guards/reporting-permission.guard.js';
import { REPORTING_PERMISSIONS } from '../reporting/reporting.constants.js';
import {
  CreateGovTemplateSchema,
  PreviewGovReportSchema,
  UpdateGovTemplateSchema,
} from './dto/gov-template.dto.js';
import { GovReportsService } from './services/gov-reports.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller(['gov-reports', 'api/v1/gov-reports'])
@UseGuards(JwtAuthGuard, ReportingPermissionGuard)
export class GovReportsController {
  constructor(
    @Inject(GovReportsService)
    private readonly govReportsService: GovReportsService,
  ) {}

  @Get('templates')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async listTemplates(@Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const templates = await this.govReportsService.listTemplates(user.tenantId);
    return { templates };
  }

  @Post('templates')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async createTemplate(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const validated = CreateGovTemplateSchema.parse(body);
    return this.govReportsService.createTemplate(user.tenantId, validated, user);
  }

  @Patch('templates/:id')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async updateTemplate(
    @Param('id') id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const user = req.user!;
    const validated = UpdateGovTemplateSchema.parse(body);
    return this.govReportsService.updateTemplate(user.tenantId, id, validated, user);
  }

  @Post('preview')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async previewReport(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const validated = PreviewGovReportSchema.parse(body);
    return this.govReportsService.previewReport(user.tenantId, validated, user);
  }

  @Post('templates/:id/export')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async exportGovReport(
    @Param('id') id: string,
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
  ) {
    const user = req.user!;
    const { fileName, content } = await this.govReportsService.generateGovExport(
      user.tenantId,
      id,
      user,
    );

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.send(content);
  }
}
