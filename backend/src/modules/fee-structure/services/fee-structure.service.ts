import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type {
  CreateDiscountRuleDto,
  CreateFeeHeadDto,
  CreateFeePlanDto,
  CreateFeePlanItemDto,
  CreateInstallmentScheduleDto,
  CreateLateFineRuleDto,
  CreateStudentCategoryDto,
  UpdateFeeHeadDto,
  UpdateFeePlanDto,
  UpdateStudentCategoryDto,
} from '../dto/fee-structure.dto.js';
import { FEE_AUDIT_ACTIONS } from '../fee-structure.constants.js';

@Injectable()
export class FeeStructureService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  // ============================================================================
  // Fee Heads
  // ============================================================================

  async createFeeHead(tenantId: string, dto: CreateFeeHeadDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.feeHead.findFirst({
        where: { tenantId, code: dto.code, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Fee head with code '${dto.code}' already exists`);
      }

      const head = await tx.feeHead.create({
        data: {
          tenantId,
          name: dto.name,
          nameBn: dto.nameBn || null,
          nameEn: dto.nameEn || null,
          code: dto.code,
          type: dto.type,
          frequency: dto.frequency,
          isRefundable: dto.isRefundable,
          description: dto.description || null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_HEAD_CREATED,
        entityType: 'FeeHead',
        entityId: head.id,
        newValues: { code: head.code, name: head.name, type: head.type },
      });

      return head;
    });
  }

  async listFeeHeads(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.feeHead.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
      });
    });
  }

  async getFeeHeadById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const head = await tx.feeHead.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!head) {
        throw new NotFoundException(`Fee head '${id}' not found`);
      }
      return head;
    });
  }

  async updateFeeHead(tenantId: string, id: string, dto: UpdateFeeHeadDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const head = await tx.feeHead.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!head) {
        throw new NotFoundException(`Fee head '${id}' not found`);
      }

      const updated = await tx.feeHead.update({
        where: { id },
        data: {
          name: dto.name ?? head.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : head.nameBn,
          nameEn: dto.nameEn !== undefined ? dto.nameEn : head.nameEn,
          type: dto.type ?? head.type,
          frequency: dto.frequency ?? head.frequency,
          isRefundable: dto.isRefundable ?? head.isRefundable,
          description: dto.description !== undefined ? dto.description : head.description,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_HEAD_UPDATED,
        entityType: 'FeeHead',
        entityId: id,
        oldValues: { name: head.name, type: head.type },
        newValues: { name: updated.name, type: updated.type },
      });

      return updated;
    });
  }

  async deleteFeeHead(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const head = await tx.feeHead.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!head) {
        throw new NotFoundException(`Fee head '${id}' not found`);
      }

      await tx.feeHead.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_HEAD_DELETED,
        entityType: 'FeeHead',
        entityId: id,
        oldValues: { code: head.code, name: head.name },
      });

      return { success: true };
    });
  }

  // ============================================================================
  // Student Categories
  // ============================================================================

  async createStudentCategory(tenantId: string, dto: CreateStudentCategoryDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.studentCategory.findFirst({
        where: { tenantId, code: dto.code, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Student category with code '${dto.code}' already exists`);
      }

      const cat = await tx.studentCategory.create({
        data: {
          tenantId,
          name: dto.name,
          nameBn: dto.nameBn || null,
          code: dto.code,
          description: dto.description || null,
          isDefault: dto.isDefault,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.STUDENT_CATEGORY_CREATED,
        entityType: 'StudentCategory',
        entityId: cat.id,
        newValues: { code: cat.code, name: cat.name },
      });

      return cat;
    });
  }

  async listStudentCategories(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.studentCategory.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'asc' },
      });
    });
  }

  async getStudentCategoryById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cat = await tx.studentCategory.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!cat) {
        throw new NotFoundException(`Student category '${id}' not found`);
      }
      return cat;
    });
  }

  async updateStudentCategory(
    tenantId: string,
    id: string,
    dto: UpdateStudentCategoryDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cat = await tx.studentCategory.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!cat) {
        throw new NotFoundException(`Student category '${id}' not found`);
      }

      const updated = await tx.studentCategory.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? cat.name,
          nameBn: dto.nameBn !== undefined ? dto.nameBn : cat.nameBn,
          description: dto.description !== undefined ? dto.description : cat.description,
          isDefault: dto.isDefault ?? cat.isDefault,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.STUDENT_CATEGORY_UPDATED,
        entityType: 'StudentCategory',
        entityId: id,
        newValues: { name: updated.name },
      });

      return updated;
    });
  }

  async deleteStudentCategory(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const cat = await tx.studentCategory.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!cat) {
        throw new NotFoundException(`Student category '${id}' not found`);
      }

      await tx.studentCategory.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.STUDENT_CATEGORY_DELETED,
        entityType: 'StudentCategory',
        entityId: id,
      });

      return { success: true };
    });
  }

  // ============================================================================
  // Fee Plans
  // ============================================================================

  async createFeePlan(tenantId: string, dto: CreateFeePlanDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const year = await tx.academicYear.findFirst({
        where: { tenantId, id: dto.academicYearId, deletedAt: null },
      });
      if (!year) {
        throw new NotFoundException(`Academic year '${dto.academicYearId}' not found`);
      }

      const existing = await tx.feePlan.findFirst({
        where: { tenantId, code: dto.code, version: 1, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Fee plan with code '${dto.code}' already exists`);
      }

      const plan = await tx.feePlan.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          name: dto.name,
          code: dto.code,
          version: 1,
          isLocked: false,
          isDefault: dto.isDefault,
          description: dto.description || null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_PLAN_CREATED,
        entityType: 'FeePlan',
        entityId: plan.id,
        newValues: { code: plan.code, version: plan.version, name: plan.name },
      });

      return plan;
    });
  }

  async listFeePlans(tenantId: string, academicYearId?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: any = { tenantId, deletedAt: null };
      if (academicYearId) {
        where.academicYearId = academicYearId;
      }
      return tx.feePlan.findMany({
        where,
        include: {
          academicYear: true,
          _count: { select: { items: true, discountRules: true, lateFineRules: true } },
        },
        orderBy: [{ code: 'asc' }, { version: 'desc' }],
      });
    });
  }

  async getFeePlanById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: {
          academicYear: true,
          items: {
            include: {
              feeHead: true,
              level: true,
              studentCategory: true,
              subjectGroup: true,
              shift: true,
            },
          },
          installments: {
            orderBy: { installmentOrder: 'asc' },
          },
          discountRules: {
            where: { deletedAt: null },
            include: { studentCategory: true },
            orderBy: { priority: 'asc' },
          },
          lateFineRules: {
            where: { deletedAt: null },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!plan) {
        throw new NotFoundException(`Fee plan '${id}' not found`);
      }

      return plan;
    });
  }

  async updateFeePlan(tenantId: string, id: string, dto: UpdateFeePlanDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${id}' not found`);
      }

      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify.',
        );
      }

      const updated = await tx.feePlan.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? plan.name,
          isDefault: dto.isDefault ?? plan.isDefault,
          description: dto.description !== undefined ? dto.description : plan.description,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_PLAN_UPDATED,
        entityType: 'FeePlan',
        entityId: id,
        newValues: { name: updated.name, isDefault: updated.isDefault },
      });

      return updated;
    });
  }

  async lockFeePlan(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${id}' not found`);
      }

      if (plan.isLocked) {
        return plan;
      }

      const updated = await tx.feePlan.update({
        where: { tenantId_id: { tenantId, id } },
        data: { isLocked: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_PLAN_LOCKED,
        entityType: 'FeePlan',
        entityId: id,
        newValues: { isLocked: true },
      });

      return updated;
    });
  }

  /**
   * Creates a new version of an existing fee plan (immutable versioning pattern).
   * Copies all items, installments, discount rules, and late fine rules.
   */
  async createNewVersion(tenantId: string, sourcePlanId: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const source = await tx.feePlan.findFirst({
        where: { tenantId, id: sourcePlanId, deletedAt: null },
        include: {
          items: true,
          installments: true,
          discountRules: { where: { deletedAt: null } },
          lateFineRules: { where: { deletedAt: null } },
        },
      });

      if (!source) {
        throw new NotFoundException(`Source fee plan '${sourcePlanId}' not found`);
      }

      // Find highest version for this plan code
      const latest = await tx.feePlan.findFirst({
        where: { tenantId, code: source.code },
        orderBy: { version: 'desc' },
      });

      const nextVersion = (latest?.version ?? source.version) + 1;

      // Lock the source plan if not already locked
      if (!source.isLocked) {
        await tx.feePlan.update({
          where: { id: source.id },
          data: { isLocked: true },
        });
      }

      // Create new unlocked plan
      const newPlan = await tx.feePlan.create({
        data: {
          tenantId,
          academicYearId: source.academicYearId,
          name: `${source.name} (v${nextVersion})`,
          code: source.code,
          version: nextVersion,
          isLocked: false,
          isDefault: source.isDefault,
          description: source.description,
        },
      });

      // Clone items
      for (const item of source.items) {
        await tx.feePlanItem.create({
          data: {
            tenantId,
            feePlanId: newPlan.id,
            feeHeadId: item.feeHeadId,
            levelId: item.levelId,
            studentCategoryId: item.studentCategoryId,
            subjectGroupId: item.subjectGroupId,
            shiftId: item.shiftId,
            amount: item.amount,
          },
        });
      }

      // Clone installments
      for (const inst of source.installments) {
        await tx.installmentSchedule.create({
          data: {
            tenantId,
            feePlanId: newPlan.id,
            name: inst.name,
            dueDate: inst.dueDate,
            percentage: inst.percentage,
            installmentOrder: inst.installmentOrder,
          },
        });
      }

      // Clone discount rules
      for (const rule of source.discountRules) {
        await tx.discountRule.create({
          data: {
            tenantId,
            feePlanId: newPlan.id,
            name: rule.name,
            code: rule.code,
            category: rule.category,
            discountType: rule.discountType,
            discountValue: rule.discountValue,
            isStackable: rule.isStackable,
            priority: rule.priority,
            minSiblings: rule.minSiblings,
            studentCategoryId: rule.studentCategoryId,
            applicableFeeHeadIds: rule.applicableFeeHeadIds as any,
          },
        });
      }

      // Clone late fine rules
      for (const fine of source.lateFineRules) {
        await tx.lateFineRule.create({
          data: {
            tenantId,
            feePlanId: newPlan.id,
            name: fine.name,
            fineType: fine.fineType,
            amount: fine.amount,
            graceDays: fine.graceDays,
            maxFineCap: fine.maxFineCap,
            applicableFeeHeadIds: fine.applicableFeeHeadIds as any,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_PLAN_NEW_VERSION,
        entityType: 'FeePlan',
        entityId: newPlan.id,
        newValues: {
          code: newPlan.code,
          version: newPlan.version,
          sourcePlanId: source.id,
        },
      });

      return this.getFeePlanById(tenantId, newPlan.id);
    });
  }

  async deleteFeePlan(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${id}' not found`);
      }

      await tx.feePlan.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: 'FEE_PLAN_DELETED',
        entityType: 'FeePlan',
        entityId: id,
      });

      return { success: true };
    });
  }

  // ============================================================================
  // Fee Plan Items
  // ============================================================================

  async addFeePlanItem(
    tenantId: string,
    planId: string,
    dto: CreateFeePlanItemDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to add items.',
        );
      }

      // Verify fee head exists
      const head = await tx.feeHead.findFirst({
        where: { tenantId, id: dto.feeHeadId, deletedAt: null },
      });
      if (!head) {
        throw new NotFoundException(`Fee head '${dto.feeHeadId}' not found`);
      }

      // Verify level if specified
      if (dto.levelId) {
        const level = await tx.level.findFirst({
          where: { tenantId, id: dto.levelId, deletedAt: null },
        });
        if (!level) throw new NotFoundException(`Level '${dto.levelId}' not found`);
      }

      // Verify student category if specified
      if (dto.studentCategoryId) {
        const cat = await tx.studentCategory.findFirst({
          where: { tenantId, id: dto.studentCategoryId, deletedAt: null },
        });
        if (!cat)
          throw new NotFoundException(`Student category '${dto.studentCategoryId}' not found`);
      }

      // Verify subject group if specified
      if (dto.subjectGroupId) {
        const group = await tx.subjectGroup.findFirst({
          where: { tenantId, id: dto.subjectGroupId, deletedAt: null },
        });
        if (!group) throw new NotFoundException(`Subject group '${dto.subjectGroupId}' not found`);
      }

      // Verify shift if specified
      if (dto.shiftId) {
        const shift = await tx.shift.findFirst({
          where: { tenantId, id: dto.shiftId, deletedAt: null },
        });
        if (!shift) throw new NotFoundException(`Shift '${dto.shiftId}' not found`);
      }

      const item = await tx.feePlanItem.create({
        data: {
          tenantId,
          feePlanId: planId,
          feeHeadId: dto.feeHeadId,
          levelId: dto.levelId || null,
          studentCategoryId: dto.studentCategoryId || null,
          subjectGroupId: dto.subjectGroupId || null,
          shiftId: dto.shiftId || null,
          amount: dto.amount,
        },
        include: { feeHead: true, level: true },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_PLAN_ITEM_CREATED,
        entityType: 'FeePlanItem',
        entityId: item.id,
        newValues: {
          feePlanId: planId,
          feeHeadId: dto.feeHeadId,
          amount: item.amount.toString(),
        },
      });

      return item;
    });
  }

  async removeFeePlanItem(tenantId: string, planId: string, itemId: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify items.',
        );
      }

      const item = await tx.feePlanItem.findFirst({
        where: { tenantId, id: itemId, feePlanId: planId },
      });
      if (!item) {
        throw new NotFoundException(`Fee plan item '${itemId}' not found in plan`);
      }

      await tx.feePlanItem.delete({ where: { tenantId_id: { tenantId, id: itemId } } });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.FEE_PLAN_ITEM_DELETED,
        entityType: 'FeePlanItem',
        entityId: itemId,
        oldValues: { feePlanId: planId, amount: item.amount.toString() },
      });

      return { success: true };
    });
  }

  // ============================================================================
  // Installment Schedules
  // ============================================================================

  async addInstallmentSchedule(
    tenantId: string,
    planId: string,
    dto: CreateInstallmentScheduleDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify installments.',
        );
      }

      const schedule = await tx.installmentSchedule.create({
        data: {
          tenantId,
          feePlanId: planId,
          name: dto.name,
          dueDate: new Date(dto.dueDate),
          percentage: dto.percentage,
          installmentOrder: dto.installmentOrder,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.INSTALLMENT_SCHEDULE_CREATED,
        entityType: 'InstallmentSchedule',
        entityId: schedule.id,
        newValues: { name: schedule.name, percentage: schedule.percentage },
      });

      return schedule;
    });
  }

  async removeInstallmentSchedule(
    tenantId: string,
    planId: string,
    scheduleId: string,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify installments.',
        );
      }

      const schedule = await tx.installmentSchedule.findFirst({
        where: { tenantId, id: scheduleId, feePlanId: planId },
      });
      if (!schedule) {
        throw new NotFoundException(`Installment schedule '${scheduleId}' not found in plan`);
      }

      await tx.installmentSchedule.delete({ where: { tenantId_id: { tenantId, id: scheduleId } } });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.INSTALLMENT_SCHEDULE_DELETED,
        entityType: 'InstallmentSchedule',
        entityId: scheduleId,
      });

      return { success: true };
    });
  }

  // ============================================================================
  // Discount Rules
  // ============================================================================

  async addDiscountRule(
    tenantId: string,
    planId: string,
    dto: CreateDiscountRuleDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify discounts.',
        );
      }

      // Verify student category if specified
      if (dto.studentCategoryId) {
        const cat = await tx.studentCategory.findFirst({
          where: { tenantId, id: dto.studentCategoryId, deletedAt: null },
        });
        if (!cat)
          throw new NotFoundException(`Student category '${dto.studentCategoryId}' not found`);
      }

      // Verify applicable fee heads if specified
      if (dto.applicableFeeHeadIds && dto.applicableFeeHeadIds.length > 0) {
        const heads = await tx.feeHead.findMany({
          where: { tenantId, id: { in: dto.applicableFeeHeadIds }, deletedAt: null },
          select: { id: true },
        });
        if (heads.length !== dto.applicableFeeHeadIds.length) {
          throw new NotFoundException('One or more applicable fee heads not found in tenant');
        }
      }

      const rule = await tx.discountRule.create({
        data: {
          tenantId,
          feePlanId: planId,
          name: dto.name,
          code: dto.code,
          category: dto.category,
          discountType: dto.discountType,
          discountValue: dto.discountValue,
          isStackable: dto.isStackable,
          priority: dto.priority,
          minSiblings: dto.minSiblings,
          studentCategoryId: dto.studentCategoryId || null,
          applicableFeeHeadIds: dto.applicableFeeHeadIds as any,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.DISCOUNT_RULE_CREATED,
        entityType: 'DiscountRule',
        entityId: rule.id,
        newValues: { code: rule.code, category: rule.category },
      });

      return rule;
    });
  }

  async removeDiscountRule(tenantId: string, planId: string, ruleId: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify discounts.',
        );
      }

      const rule = await tx.discountRule.findFirst({
        where: { tenantId, id: ruleId, feePlanId: planId, deletedAt: null },
      });
      if (!rule) {
        throw new NotFoundException(`Discount rule '${ruleId}' not found in plan`);
      }

      await tx.discountRule.update({
        where: { tenantId_id: { tenantId, id: ruleId } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.DISCOUNT_RULE_DELETED,
        entityType: 'DiscountRule',
        entityId: ruleId,
      });

      return { success: true };
    });
  }

  // ============================================================================
  // Late Fine Rules
  // ============================================================================

  async addLateFineRule(
    tenantId: string,
    planId: string,
    dto: CreateLateFineRuleDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify late fines.',
        );
      }

      // Verify applicable fee heads if specified
      if (dto.applicableFeeHeadIds && dto.applicableFeeHeadIds.length > 0) {
        const heads = await tx.feeHead.findMany({
          where: { tenantId, id: { in: dto.applicableFeeHeadIds }, deletedAt: null },
          select: { id: true },
        });
        if (heads.length !== dto.applicableFeeHeadIds.length) {
          throw new NotFoundException('One or more applicable fee heads not found in tenant');
        }
      }

      const rule = await tx.lateFineRule.create({
        data: {
          tenantId,
          feePlanId: planId,
          name: dto.name,
          fineType: dto.fineType,
          amount: dto.amount,
          graceDays: dto.graceDays,
          maxFineCap: dto.maxFineCap || null,
          applicableFeeHeadIds: dto.applicableFeeHeadIds as any,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.LATE_FINE_RULE_CREATED,
        entityType: 'LateFineRule',
        entityId: rule.id,
        newValues: { name: rule.name, fineType: rule.fineType },
      });

      return rule;
    });
  }

  async removeLateFineRule(tenantId: string, planId: string, ruleId: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const plan = await tx.feePlan.findFirst({
        where: { tenantId, id: planId, deletedAt: null },
      });
      if (!plan) {
        throw new NotFoundException(`Fee plan '${planId}' not found`);
      }
      if (plan.isLocked) {
        throw new ConflictException(
          'Fee plan is locked and immutable. Create a new version to modify late fines.',
        );
      }

      const rule = await tx.lateFineRule.findFirst({
        where: { tenantId, id: ruleId, feePlanId: planId, deletedAt: null },
      });
      if (!rule) {
        throw new NotFoundException(`Late fine rule '${ruleId}' not found in plan`);
      }

      await tx.lateFineRule.update({
        where: { tenantId_id: { tenantId, id: ruleId } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: FEE_AUDIT_ACTIONS.LATE_FINE_RULE_DELETED,
        entityType: 'LateFineRule',
        entityId: ruleId,
      });

      return { success: true };
    });
  }
}
