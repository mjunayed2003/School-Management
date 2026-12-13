import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { z } from 'zod';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  ReportingPermissionGuard,
  RequireReportingPermission,
} from '../reporting/guards/reporting-permission.guard.js';
import { REPORTING_PERMISSIONS } from '../reporting/reporting.constants.js';
import {
  CreateGovTemplateSchema,
  ExportGovReportSchema,
  PreviewGovReportSchema,
  UpdateGovTemplateSchema,
} from './dto/gov-template.dto.js';
import { GovReportsService } from './services/gov-reports.service.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

function parseOrBadRequest<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (!result.success) {
    throw new BadRequestException({
      message: result.error.issues[0]?.message || 'Invalid request payload',
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

@Controller(['gov-reports', 'api/v1/gov-reports'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, ReportingPermissionGuard)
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
    const validated = parseOrBadRequest(CreateGovTemplateSchema, body);
    return this.govReportsService.createTemplate(user.tenantId, validated, user);
  }

  @Patch('templates/:id')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async updateTemplate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const user = req.user!;
    const validated = parseOrBadRequest(UpdateGovTemplateSchema, body);
    return this.govReportsService.updateTemplate(user.tenantId, id, validated, user);
  }

  @Post('preview')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async previewReport(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const user = req.user!;
    const validated = parseOrBadRequest(PreviewGovReportSchema, body);
    return this.govReportsService.previewReport(user.tenantId, validated, user);
  }

  @Post('export')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async exportAdHocGovReport(
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
  ) {
    const user = req.user!;
    const validated = parseOrBadRequest(ExportGovReportSchema, body);
    const { fileName, content } = await this.govReportsService.generateAdHocGovExport(
      user.tenantId,
      validated,
      user,
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.send(content);
  }

  @Post('templates/:id/export')
  @RequireReportingPermission(REPORTING_PERMISSIONS.GOV_REPORT_GENERATE)
  async exportGovReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
  ) {
    const user = req.user!;
    const { fileName, content } = await this.govReportsService.generateGovExport(
      user.tenantId,
      id,
      user,
    );

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.send(content);
  }
}
