import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { UpdateAiTenantSettingsDto } from '../dto/draft-review.dto.js';
import { AI_LIMITS } from '../ai.constants.js';

@Injectable()
export class AiSettingsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Retrieves AI configuration for tenant.
   */
  async getSettings(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      let settings = await tx.aiTenantSetting.findFirst({
        where: { tenantId },
      });

      if (!settings) {
        settings = await tx.aiTenantSetting.create({
          data: {
            tenantId,
            isAiEnabled: true,
            isRiskIndicatorEnabled: true,
            monthlyCostCapUsdCents: AI_LIMITS.DEFAULT_MONTHLY_COST_CAP_USD_CENTS,
            rateLimitPerMinute: AI_LIMITS.DEFAULT_RATE_LIMIT_PER_MINUTE,
          },
        });
      }

      return settings;
    });
  }

  /**
   * Updates AI configuration (opt-in/opt-out, cost caps, and quotas) for tenant.
   */
  async updateSettings(
    tenantId: string,
    dto: UpdateAiTenantSettingsDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const updateData: Record<string, unknown> = {};
      if (dto.isAiEnabled !== undefined) updateData.isAiEnabled = dto.isAiEnabled;
      if (dto.isRiskIndicatorEnabled !== undefined)
        updateData.isRiskIndicatorEnabled = dto.isRiskIndicatorEnabled;
      if (dto.monthlyCostCapUsdCents !== undefined)
        updateData.monthlyCostCapUsdCents = dto.monthlyCostCapUsdCents;
      if (dto.rateLimitPerMinute !== undefined)
        updateData.rateLimitPerMinute = dto.rateLimitPerMinute;

      const updated = await tx.aiTenantSetting.upsert({
        where: { tenantId },
        update: updateData,
        create: {
          tenantId,
          isAiEnabled: dto.isAiEnabled ?? true,
          isRiskIndicatorEnabled: dto.isRiskIndicatorEnabled ?? true,
          monthlyCostCapUsdCents:
            dto.monthlyCostCapUsdCents ?? AI_LIMITS.DEFAULT_MONTHLY_COST_CAP_USD_CENTS,
          rateLimitPerMinute: dto.rateLimitPerMinute ?? AI_LIMITS.DEFAULT_RATE_LIMIT_PER_MINUTE,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'AI_SETTINGS_UPDATED',
        entityType: 'AiTenantSetting',
        entityId: updated.id,
      });

      return updated;
    });
  }
}
