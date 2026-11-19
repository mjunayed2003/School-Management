import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { CreatePersonMappingDto } from '../dto/person-mapping.dto.js';
import type { DevicePersonMapping } from '@prisma/client';

export interface ResolvedPersonTarget {
  targetType: 'STUDENT' | 'TEACHER';
  targetId: string;
}

@Injectable()
export class DevicePersonMappingService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  /**
   * Maps a physical device person ID (numeric PIN or ID registered on biometric machine)
   * to a cloud student or teacher.
   */
  async createMapping(
    tenantId: string,
    dto: CreatePersonMappingDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DevicePersonMapping> {
    const targetId = dto.targetType === 'STUDENT' ? dto.studentId : dto.teacherId;
    if (!targetId) {
      throw new BadRequestException(
        dto.targetType === 'STUDENT'
          ? 'studentId is required when targetType is STUDENT'
          : 'teacherId is required when targetType is TEACHER',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify target person exists in this tenant
      if (dto.targetType === 'STUDENT' && dto.studentId) {
        const student = await tx.student.findFirst({
          where: { tenantId, id: dto.studentId },
        });
        if (!student) {
          throw new NotFoundException(`Student ${dto.studentId} not found`);
        }
      } else if (dto.targetType === 'TEACHER' && dto.teacherId) {
        const teacher = await tx.teacher.findFirst({
          where: { tenantId, id: dto.teacherId },
        });
        if (!teacher) {
          throw new NotFoundException(`Teacher ${dto.teacherId} not found`);
        }
      }

      // 2. Check if personId already mapped in this tenant
      const existing = await tx.devicePersonMapping.findUnique({
        where: {
          tenantId_personId: {
            tenantId,
            personId: dto.personId,
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Device person ID "${dto.personId}" is already mapped in this institution`,
        );
      }

      // 3. Create mapping
      const mapping = await tx.devicePersonMapping.create({
        data: {
          tenantId,
          personId: dto.personId,
          targetType: dto.targetType,
          studentId: dto.targetType === 'STUDENT' && dto.studentId ? dto.studentId : null,
          teacherId: dto.targetType === 'TEACHER' && dto.teacherId ? dto.teacherId : null,
          deviceId: dto.deviceId ?? null,
        },
      });

      // 4. Audit
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEVICE_PERSON_MAPPED',
        entityType: 'DEVICE_PERSON_MAPPING',
        entityId: mapping.id,
        newValues: {
          personId: dto.personId,
          targetType: dto.targetType,
          targetId,
        },
      });

      return mapping;
    });
  }

  /**
   * Resolves a device user ID to a student or teacher record.
   */
  async resolvePerson(tenantId: string, personId: string): Promise<ResolvedPersonTarget | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const mapping = await tx.devicePersonMapping.findUnique({
        where: {
          tenantId_personId: {
            tenantId,
            personId,
          },
        },
      });

      if (!mapping) {
        return null;
      }

      const targetId = mapping.studentId || mapping.teacherId;
      if (!targetId) return null;

      return {
        targetType: mapping.targetType as 'STUDENT' | 'TEACHER',
        targetId,
      };
    });
  }

  /**
   * Deletes a mapping.
   */
  async deleteMapping(
    tenantId: string,
    mappingId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<void> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const mapping = await tx.devicePersonMapping.findFirst({
        where: { tenantId, id: mappingId },
      });

      if (!mapping) {
        throw new NotFoundException(`Mapping ${mappingId} not found`);
      }

      await tx.devicePersonMapping.delete({
        where: { tenantId_id: { tenantId, id: mappingId } },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'DEVICE_PERSON_UNMAPPED',
        entityType: 'DEVICE_PERSON_MAPPING',
        entityId: mappingId,
        oldValues: {
          personId: mapping.personId,
          targetType: mapping.targetType,
          targetId: mapping.studentId || mapping.teacherId,
        },
      });
    });
  }

  /**
   * Lists all mappings in tenant.
   */
  async listMappings(tenantId: string): Promise<DevicePersonMapping[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.devicePersonMapping.findMany({
        where: { tenantId },
        orderBy: { createdAt: 'desc' },
      });
    });
  }
}
