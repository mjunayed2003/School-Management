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
import type { DevicePersonMapping, DeviceTargetType } from '@prisma/client';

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
  ): Promise<{ personId: string }> {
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

      return { personId: mapping.personId };
    });
  }

  /**
   * Lists mappings in tenant with student/teacher/device details and pagination.
   */
  async listMappings(
    tenantId: string,
    query?: { page?: number; limit?: number; q?: string; targetType?: DeviceTargetType },
  ): Promise<{ data: DevicePersonMapping[]; total: number; page: number; limit: number }> {
    const page = Math.max(1, query?.page ?? 1);
    const limit = Math.min(100, Math.max(1, query?.limit ?? 50));
    const q = query?.q?.trim();

    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Record<string, unknown> = { tenantId };
      if (query?.targetType) where.targetType = query.targetType;
      if (q) {
        where.OR = [
          { personId: { contains: q, mode: 'insensitive' } },
          { student: { nameEn: { contains: q, mode: 'insensitive' } } },
          { student: { studentCode: { contains: q, mode: 'insensitive' } } },
          { teacher: { nameEn: { contains: q, mode: 'insensitive' } } },
          { device: { name: { contains: q, mode: 'insensitive' } } },
        ];
      }

      const [data, total] = await Promise.all([
        tx.devicePersonMapping.findMany({
          where,
          include: {
            student: { select: { id: true, nameEn: true, nameBn: true, studentCode: true } },
            teacher: { select: { id: true, nameEn: true, nameBn: true, designation: true } },
            device: { select: { id: true, name: true, location: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        tx.devicePersonMapping.count({ where }),
      ]);

      return { data, total, page, limit };
    });
  }
}
