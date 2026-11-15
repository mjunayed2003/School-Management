import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { CreateGradeScaleDto, UpdateGradeScaleDto } from '../dto/grading.dto.js';
import { GRADE_SCALE_PRESETS } from '../engine/grade-scale.presets.js';
import { validateGradeScaleRows } from '../engine/grade-scale.validator.js';
import type { GradeScaleDefinition } from '../engine/grading.types.js';
import { GRADING_AUDIT_ACTIONS } from '../grading.constants.js';

@Injectable()
export class GradeScaleService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
  ) {}

  /**
   * Create a new custom or predefined grade scale.
   */
  async createGradeScale(tenantId: string, dto: CreateGradeScaleDto, actorId: string) {
    // 1. Validate rows coverage and boundaries
    const validation = validateGradeScaleRows(dto.rows);
    if (!validation.isValid) {
      throw new BadRequestException(
        `Invalid grade scale configuration: ${validation.errors.join('; ')}`,
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 2. Check duplicate name
      const existing = await tx.gradeScale.findFirst({
        where: { tenantId, name: dto.name, deletedAt: null },
      });
      if (existing) {
        throw new ConflictException(`Grade scale with name '${dto.name}' already exists`);
      }

      // 3. Create scale header
      const scale = await tx.gradeScale.create({
        data: {
          tenantId,
          name: dto.name,
          scaleType: dto.scaleType,
          isDefault: dto.isDefault,
        },
      });

      // 4. Create scale rows
      for (const row of dto.rows) {
        await tx.gradeScaleRow.create({
          data: {
            tenantId,
            gradeScaleId: scale.id,
            minPercentage: row.minPercentage,
            maxPercentage: row.maxPercentage,
            letter: row.letter,
            gradePoint: row.gradePoint,
            isFail: Boolean(row.isFail),
            description: row.description || null,
          },
        });
      }

      // 5. Audit
      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.SCALE_CREATED,
        entityType: 'GradeScale',
        entityId: scale.id,
        newValues: { name: scale.name, scaleType: scale.scaleType, rowCount: dto.rows.length },
      });

      return this.getGradeScaleByIdInternal(tx, tenantId, scale.id);
    });
  }

  /**
   * Populate a preset grade scale (e.g. GPA_5, CGPA_4, PERCENTAGE).
   */
  async createPresetGradeScale(
    tenantId: string,
    presetKey: 'GPA_5' | 'CGPA_4' | 'PERCENTAGE',
    actorId: string,
    customName?: string,
  ) {
    const preset = GRADE_SCALE_PRESETS[presetKey];
    if (!preset) {
      throw new BadRequestException(`Unknown preset '${presetKey}'`);
    }

    const name = customName || preset.name;
    return this.createGradeScale(
      tenantId,
      {
        name,
        scaleType: preset.scaleType,
        isDefault: false,
        rows: preset.rows.map((r) => ({
          minPercentage: r.minPercentage,
          maxPercentage: r.maxPercentage,
          letter: r.letter,
          gradePoint: r.gradePoint,
          isFail: Boolean(r.isFail),
          description: r.description ?? null,
        })),
      },
      actorId,
    );
  }

  /**
   * Update an existing grade scale.
   */
  async updateGradeScale(tenantId: string, id: string, dto: UpdateGradeScaleDto, actorId: string) {
    if (dto.rows) {
      const validation = validateGradeScaleRows(dto.rows);
      if (!validation.isValid) {
        throw new BadRequestException(
          `Invalid grade scale configuration: ${validation.errors.join('; ')}`,
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const scale = await tx.gradeScale.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!scale) {
        throw new NotFoundException(`Grade scale '${id}' not found`);
      }

      if (dto.name && dto.name !== scale.name) {
        const duplicate = await tx.gradeScale.findFirst({
          where: { tenantId, name: dto.name, deletedAt: null, NOT: { id } },
        });
        if (duplicate) {
          throw new ConflictException(`Grade scale with name '${dto.name}' already exists`);
        }
      }

      // Update header
      const updated = await tx.gradeScale.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          name: dto.name ?? scale.name,
          isDefault: dto.isDefault !== undefined ? dto.isDefault : scale.isDefault,
        },
      });

      // If rows are provided, replace existing rows after checking policy locks
      if (dto.rows) {
        // Immutability Check: Cannot alter rows if referenced by any locked grading policy
        const lockedPolicy = await tx.gradingPolicy.findFirst({
          where: { tenantId, gradeScaleId: id, isLocked: true, deletedAt: null },
        });
        if (lockedPolicy) {
          throw new ConflictException(
            `Cannot modify grade scale rows: It is referenced by locked grading policy '${lockedPolicy.code}' (v${lockedPolicy.version}). Modifying it would invalidate published exam results. Create a new grade scale instead.`,
          );
        }

        await tx.gradeScaleRow.deleteMany({
          where: { tenantId, gradeScaleId: id },
        });

        for (const row of dto.rows) {
          await tx.gradeScaleRow.create({
            data: {
              tenantId,
              gradeScaleId: id,
              minPercentage: row.minPercentage,
              maxPercentage: row.maxPercentage,
              letter: row.letter,
              gradePoint: row.gradePoint,
              isFail: Boolean(row.isFail),
              description: row.description || null,
            },
          });
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.SCALE_UPDATED,
        entityType: 'GradeScale',
        entityId: id,
        oldValues: { name: scale.name },
        newValues: { name: updated.name },
      });

      return this.getGradeScaleByIdInternal(tx, tenantId, id);
    });
  }

  /**
   * Soft-delete a grade scale.
   */
  async deleteGradeScale(tenantId: string, id: string, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const scale = await tx.gradeScale.findFirst({
        where: { tenantId, id, deletedAt: null },
      });
      if (!scale) {
        throw new NotFoundException(`Grade scale '${id}' not found`);
      }

      // Referential integrity check: cannot delete if active policies use this scale
      const hasPolicy = await tx.gradingPolicy.findFirst({
        where: { tenantId, gradeScaleId: id, deletedAt: null },
      });
      if (hasPolicy) {
        throw new ConflictException(
          'Cannot delete grade scale: Active grading policies reference this scale',
        );
      }

      await tx.gradeScale.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: GRADING_AUDIT_ACTIONS.SCALE_DELETED,
        entityType: 'GradeScale',
        entityId: id,
      });

      return { success: true };
    });
  }

  /**
   * List all grade scales for a tenant.
   */
  async listGradeScales(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.gradeScale.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          rows: {
            orderBy: { minPercentage: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  /**
   * Get single grade scale by ID.
   */
  async getGradeScaleById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const scale = await this.getGradeScaleByIdInternal(tx, tenantId, id);
      if (!scale) {
        throw new NotFoundException(`Grade scale '${id}' not found`);
      }
      return scale;
    });
  }

  private async getGradeScaleByIdInternal(tx: any, tenantId: string, id: string) {
    return tx.gradeScale.findFirst({
      where: { tenantId, id, deletedAt: null },
      include: {
        rows: {
          orderBy: { minPercentage: 'desc' },
        },
      },
    });
  }
}
