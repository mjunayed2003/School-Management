import { Inject, Injectable } from '@nestjs/common';
import { FeeStructureService } from './services/fee-structure.service.js';
import { FeeCalculationService } from './services/fee-calculation.service.js';
import type { FeeCalculationRequestDto } from './dto/fee-structure.dto.js';
import type { FeeCalculationBreakdown } from './engine/fee-engine.types.js';

export * from './engine/index.js';

@Injectable()
export class FeeStructurePublicApi {
  constructor(
    @Inject(FeeStructureService) private readonly feeStructureService: FeeStructureService,
    @Inject(FeeCalculationService) private readonly feeCalculationService: FeeCalculationService,
  ) {}

  /**
   * Calculates student fees given a tenant, plan, and student profile.
   */
  async calculateStudentFees(
    tenantId: string,
    req: FeeCalculationRequestDto,
  ): Promise<FeeCalculationBreakdown> {
    return this.feeCalculationService.calculateFees(tenantId, req);
  }

  /**
   * Fetches a fee plan by ID within a tenant.
   */
  async getFeePlanById(tenantId: string, planId: string) {
    return this.feeStructureService.getFeePlanById(tenantId, planId);
  }

  /**
   * Locks a fee plan (e.g. when an invoice is issued against it).
   */
  async lockFeePlan(tenantId: string, planId: string, actorId: string) {
    return this.feeStructureService.lockFeePlan(tenantId, planId, actorId);
  }
}
