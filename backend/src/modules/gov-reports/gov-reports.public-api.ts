import { Inject, Injectable } from '@nestjs/common';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type {
  CreateGovTemplateDto,
  PreviewGovReportDto,
} from './dto/gov-template.dto.js';
import { GovReportsService } from './services/gov-reports.service.js';

export interface GovReportsPublicService {
  previewReport(
    tenantId: string,
    dto: PreviewGovReportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<Record<string, unknown>>;

  createTemplate(
    tenantId: string,
    dto: CreateGovTemplateDto,
    principal: AuthenticatedPrincipal,
  ): Promise<Record<string, unknown>>;
}

@Injectable()
export class GovReportsPublicServiceImpl implements GovReportsPublicService {
  constructor(
    @Inject(GovReportsService)
    private readonly govReportsService: GovReportsService,
  ) {}

  async previewReport(
    tenantId: string,
    dto: PreviewGovReportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<Record<string, unknown>> {
    return this.govReportsService.previewReport(tenantId, dto, principal);
  }

  async createTemplate(
    tenantId: string,
    dto: CreateGovTemplateDto,
    principal: AuthenticatedPrincipal,
  ): Promise<Record<string, unknown>> {
    return this.govReportsService.createTemplate(tenantId, dto, principal);
  }
}
