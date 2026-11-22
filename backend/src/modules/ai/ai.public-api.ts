import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { StudentRiskCalculationResult } from './ai.types.js';

@Injectable()
export class AiPublicApi {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Checks whether AI capabilities are opted in and enabled for the tenant.
   */
  async isAiEnabledForTenant(tenantId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const settings = await tx.aiTenantSetting.findFirst({
        where: { tenantId },
      });
      return settings ? settings.isAiEnabled : true;
    });
  }

  /**
   * Checks whether the in-process student risk indicator is enabled for the tenant.
   */
  async isRiskIndicatorEnabled(tenantId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const settings = await tx.aiTenantSetting.findFirst({
        where: { tenantId },
      });
      return settings ? settings.isRiskIndicatorEnabled : true;
    });
  }

  /**
   * Queries the latest risk level snapshot for a student (advisory indicator for internal faculty).
   */
  async getLatestStudentRiskSummary(
    tenantId: string,
    studentId: string,
  ): Promise<{ riskLevel: string; score: number } | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const snapshot = await tx.riskSnapshot.findFirst({
        where: { tenantId, studentId },
        orderBy: { calculatedAt: 'desc' },
      });

      if (!snapshot) return null;

      return {
        riskLevel: snapshot.riskLevel,
        score: Number(snapshot.overallRiskScore),
      };
    });
  }
}
