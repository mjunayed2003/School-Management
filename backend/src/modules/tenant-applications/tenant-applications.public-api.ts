import { Inject, Injectable } from '@nestjs/common';
import type { SubmitApplicationDto } from './dto/submit-application.dto.js';
import { TenantApplicationsRetentionService } from './services/tenant-applications-retention.service.js';
import { TenantApplicationsService } from './services/tenant-applications.service.js';

export interface TenantApplicationsPublicApi {
  submitApplication(
    dto: SubmitApplicationDto,
    clientIp: string,
  ): Promise<{ success: boolean; message: string }>;
  getPublicPlans(): Promise<unknown>;
  anonymizeExpiredApplications(retentionDays?: number): Promise<{ anonymizedCount: number }>;
}

@Injectable()
export class TenantApplicationsPublicApiImpl implements TenantApplicationsPublicApi {
  constructor(
    @Inject(TenantApplicationsService)
    private readonly service: TenantApplicationsService,
    @Inject(TenantApplicationsRetentionService)
    private readonly retentionService: TenantApplicationsRetentionService,
  ) {}

  async submitApplication(dto: SubmitApplicationDto, clientIp: string) {
    return this.service.submitApplication(dto, clientIp);
  }

  async getPublicPlans() {
    return this.service.getPublicPlans();
  }

  async anonymizeExpiredApplications(retentionDays?: number) {
    return this.retentionService.anonymizeExpiredApplications(retentionDays);
  }
}
