import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CreateGradingPolicyDto, UpdateGradingPolicyDto } from '../dto/grading.dto.js';
import { GRADING_AUDIT_ACTIONS } from '../grading.constants.js';

@Injectable()
export class GradingPolicyService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Create a new grading policy. Starts at version 1, unlocked.
   */
  async createGradingPolicy(tenantId: string, dto: CreateGradingPolicyDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify grade scale exists within this tenant
      const scale = await tx.gradeScale.findFirst({
        where: { tenantId, id: dto.gradeScaleId, deletedAt: null },
      });
      if (!scale) {
        throw new NotFoundException(`Grade scale '${dto.gradeScaleId}' not found`);
      }

      // 2. Check duplicate code at version 1
      const existing = await tx.gradingPolicy.findFirst({
        where: { tenantId, code: dto.code, version: 1, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Grading policy with code '${dto.code}' already exists`);
      }

      const policy = await tx.gradingPolicy.create({
        data: {
          tenantId,
          gradeScaleId: dto.gradeScaleId,
          name: dto.name,
          code: dto.code,
          version: 1,
          isLocked: false,
          isDefault: dto.isDefault,
          description: dto.description || null,
          passMarkPercentage: dto.passMarkPercentage,
          componentPassRequired: dto.componentPassRequired,
          failAnySubjectFailsAll: dto.failAnySubjectFailsAll,
          optionalSubjectRule: dto.optionalSubjectRule as any,
          creditWeighted: dto.creditWeighted,
          roundingRule: dto.roundingRule,
          decimalPlaces: dto.decimalPlaces,
          tieBreakerRules: dto.tieBreakerRules as any,
        },
        include: { gradeScale: { include: { rows: true } } },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.POLICY_CREATED,
        entityType: 'GradingPolicy',
        entityId: policy.id,
        newValues: { code: policy.code, version: policy.version, name: policy.name },
      });

      return policy;
    });
  }

  /**
   * Update an existing grading policy.
   * If the policy is locked, mutating in-place is strictly rejected; client must call createNewVersion.
   */
  async updateGradingPolicy(
    tenantId: string,
    id: string,
    dto: UpdateGradingPolicyDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const policy = await tx.gradingPolicy.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!policy) {
        throw new NotFoundException(`Grading policy '${id}' not found`);
      }

      // Immutability Check: Locked policies cannot be modified in-place
      if (policy.isLocked) {
        throw new ConflictException(
          `Grading policy '${policy.code}' (v${policy.version}) is locked because it was used in published exam results. Modifications must create a new policy version.`,
        );
      }

      const updated = await tx.gradingPolicy.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? policy.name,
          description: dto.description !== undefined ? dto.description : policy.description,
          passMarkPercentage: dto.passMarkPercentage ?? policy.passMarkPercentage,
          componentPassRequired: dto.componentPassRequired ?? policy.componentPassRequired,
          failAnySubjectFailsAll: dto.failAnySubjectFailsAll ?? policy.failAnySubjectFailsAll,
          optionalSubjectRule: (dto.optionalSubjectRule as any) ?? policy.optionalSubjectRule,
          creditWeighted: dto.creditWeighted ?? policy.creditWeighted,
          roundingRule: dto.roundingRule ?? policy.roundingRule,
          decimalPlaces: dto.decimalPlaces ?? policy.decimalPlaces,
          tieBreakerRules: (dto.tieBreakerRules as any) ?? policy.tieBreakerRules,
          isDefault: dto.isDefault ?? policy.isDefault,
        },
        include: { gradeScale: { include: { rows: true } } },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.POLICY_CREATED,
        entityType: 'GradingPolicy',
        entityId: id,
        oldValues: { name: policy.name },
        newValues: { name: updated.name },
      });

      return updated;
    });
  }

  /**
   * Creates a new version of a locked or active policy.
   * Increments the version integer and leaves the new version unlocked.
   */
  async createNewVersion(
    tenantId: string,
    policyId: string,
    updates: UpdateGradingPolicyDto,
    actorId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const base = await tx.gradingPolicy.findFirst({
        where: { tenantId, id: policyId, deletedAt: null },
      });
      if (!base) {
        throw new NotFoundException(`Grading policy '${policyId}' not found`);
      }

      // Find the highest version number for this code
      const latest = await tx.gradingPolicy.findFirst({
        where: { tenantId, code: base.code },
        orderBy: { version: 'desc' },
      });

      const nextVersion = (latest?.version || base.version) + 1;

      const newPolicy = await tx.gradingPolicy.create({
        data: {
          tenantId,
          gradeScaleId: base.gradeScaleId,
          name: updates.name ?? base.name,
          code: base.code,
          version: nextVersion,
          isLocked: false,
          isDefault: updates.isDefault ?? base.isDefault,
          description: updates.description !== undefined ? updates.description : base.description,
          passMarkPercentage: updates.passMarkPercentage ?? base.passMarkPercentage,
          componentPassRequired: updates.componentPassRequired ?? base.componentPassRequired,
          failAnySubjectFailsAll: updates.failAnySubjectFailsAll ?? base.failAnySubjectFailsAll,
          optionalSubjectRule: (updates.optionalSubjectRule as any) ?? base.optionalSubjectRule,
          creditWeighted: updates.creditWeighted ?? base.creditWeighted,
          roundingRule: updates.roundingRule ?? base.roundingRule,
          decimalPlaces: updates.decimalPlaces ?? base.decimalPlaces,
          tieBreakerRules: (updates.tieBreakerRules as any) ?? base.tieBreakerRules,
        },
        include: { gradeScale: { include: { rows: true } } },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.POLICY_VERSIONED,
        entityType: 'GradingPolicy',
        entityId: newPolicy.id,
        metadata: { previousVersion: base.version, newVersion: nextVersion },
        newValues: { code: newPolicy.code, version: nextVersion },
      });

      return newPolicy;
    });
  }

  /**
   * Lock a policy version when used by a published exam result.
   */
  async lockGradingPolicy(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const policy = await tx.gradingPolicy.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!policy) {
        throw new NotFoundException(`Grading policy '${id}' not found`);
      }

      if (policy.isLocked) {
        return policy;
      }

      const locked = await tx.gradingPolicy.update({
        where: { tenantId_id: { tenantId, id } },
        data: { isLocked: true },
        include: { gradeScale: { include: { rows: true } } },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.POLICY_LOCKED,
        entityType: 'GradingPolicy',
        entityId: id,
        newValues: { isLocked: true, version: policy.version },
      });

      return locked;
    });
  }

  /**
   * List all policies (latest version per code or all versions).
   */
  async listGradingPolicies(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.gradingPolicy.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          gradeScale: {
            include: { rows: { orderBy: { minPercentage: 'desc' } } },
          },
        },
        orderBy: [{ code: 'asc' }, { version: 'desc' }],
      });
    });
  }

  /**
   * Get single policy by ID.
   */
  async getGradingPolicyById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const policy = await tx.gradingPolicy.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: {
          gradeScale: {
            include: { rows: { orderBy: { minPercentage: 'desc' } } },
          },
        },
      });
      if (!policy) {
        throw new NotFoundException(`Grading policy '${id}' not found`);
      }
      return policy;
    });
  }
}
