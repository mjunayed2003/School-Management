import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { calculateStudentFees } from '../engine/fee-calculator.js';
import type {
  FeeCalculationBreakdown,
  FeeCalculationContext,
  FeePlanInput,
} from '../engine/fee-engine.types.js';
import type { FeeCalculationRequestDto } from '../dto/fee-structure.dto.js';

@Injectable()
export class FeeCalculationService {
  constructor(@Inject(TenantDbService) private readonly tenantDb: TenantDbService) {}

  /**
   * Loads the fee plan configuration and executes the pure calculation engine.
   */
  async calculateFees(
    tenantId: string,
    req: FeeCalculationRequestDto,
  ): Promise<FeeCalculationBreakdown> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: req.feePlanId, deletedAt: null },
        include: {
          items: {
            include: { feeHead: true },
          },
          discountRules: {
            where: { deletedAt: null },
          },
          lateFineRules: {
            where: { deletedAt: null },
          },
        },
      });

      if (!plan) {
        throw new NotFoundException(`Fee plan '${req.feePlanId}' not found`);
      }

      const planInput: FeePlanInput = {
        id: plan.id,
        name: plan.name,
        code: plan.code,
        version: plan.version,
        items: plan.items.map((item) => ({
          id: item.id,
          feeHeadId: item.feeHeadId,
          feeHeadName: item.feeHead.name,
          feeHeadCode: item.feeHead.code,
          levelId: item.levelId,
          studentCategoryId: item.studentCategoryId,
          subjectGroupId: item.subjectGroupId,
          shiftId: item.shiftId,
          amount: item.amount,
        })),
        discountRules: plan.discountRules.map((rule) => ({
          id: rule.id,
          name: rule.name,
          code: rule.code,
          category: rule.category as any,
          discountType: rule.discountType as any,
          discountValue: rule.discountValue,
          isStackable: rule.isStackable,
          priority: rule.priority,
          minSiblings: rule.minSiblings,
          studentCategoryId: rule.studentCategoryId,
          applicableFeeHeadIds: Array.isArray(rule.applicableFeeHeadIds)
            ? (rule.applicableFeeHeadIds as string[])
            : [],
        })),
        lateFineRules: plan.lateFineRules.map((rule) => ({
          id: rule.id,
          name: rule.name,
          fineType: rule.fineType as any,
          amount: rule.amount,
          graceDays: rule.graceDays,
          maxFineCap: rule.maxFineCap,
          applicableFeeHeadIds: Array.isArray(rule.applicableFeeHeadIds)
            ? (rule.applicableFeeHeadIds as string[])
            : [],
        })),
      };

      const context: FeeCalculationContext = {
        student: {
          studentId: req.studentId,
          levelId: req.levelId,
          studentCategoryId: req.studentCategoryId ?? null,
          subjectGroupId: req.subjectGroupId ?? null,
          shiftId: req.shiftId ?? null,
          siblingCount: req.siblingCount,
        },
        feePlan: planInput,
        dueDate: req.dueDate ?? null,
        paymentDate: req.paymentDate ?? null,
        roundingRule: req.roundingRule,
      };

      return calculateStudentFees(context);
    });
  }
}
