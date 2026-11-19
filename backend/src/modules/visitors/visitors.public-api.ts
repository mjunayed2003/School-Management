import { Inject, Injectable } from '@nestjs/common';
import { VisitorsService } from './services/visitors.service.js';
import type { DailyVisitorReport } from './visitors.types.js';

export interface VisitorsPublicService {
  getDailyReport(tenantId: string, dateStr?: string): Promise<DailyVisitorReport>;
  cleanupExpiredVisitorLogs(
    tenantId: string,
    retentionDays?: number,
  ): Promise<{ deletedCount: number }>;
}

@Injectable()
export class VisitorsPublicServiceImpl implements VisitorsPublicService {
  constructor(
    @Inject(VisitorsService)
    private readonly visitorsService: VisitorsService,
  ) {}

  async getDailyReport(tenantId: string, dateStr?: string): Promise<DailyVisitorReport> {
    const dummyPrincipal = {
      tenantId,
      userId: 'system-internal',
      role: 'SUPER_ADMIN',
    };
    return this.visitorsService.getDailyReport(tenantId, dateStr || '', dummyPrincipal);
  }

  async cleanupExpiredVisitorLogs(
    tenantId: string,
    retentionDays?: number,
  ): Promise<{ deletedCount: number }> {
    return this.visitorsService.cleanupExpiredVisitorLogs(tenantId, retentionDays);
  }
}
