import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { CreateTeachingLoadDto } from '../dto/teaching-load.dto.js';

@Injectable()
export class TeachingLoadService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async createTeachingLoad(tenantId: string, dto: CreateTeachingLoadDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.teachingLoad.findFirst({
        where: {
          tenantId,
          academicYearId: dto.academicYearId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
          teacherId: dto.teacherId,
        },
      });

      if (existing) {
        throw new ConflictException(
          'Teaching load already configured for this teacher, section, and subject',
        );
      }

      return tx.teachingLoad.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          levelId: dto.levelId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
          subjectName: dto.subjectName,
          teacherId: dto.teacherId,
          weeklyPeriodsRequired: dto.weeklyPeriodsRequired,
          consecutivePeriodsRequired: dto.consecutivePeriodsRequired ?? 1,
          requiresLabRoom: dto.requiresLabRoom ?? false,
          preferredRoomId: dto.preferredRoomId ?? null,
        },
      });
    });
  }

  async listTeachingLoads(tenantId: string, academicYearId?: string, sectionId?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.teachingLoad.findMany({
        where: {
          tenantId,
          ...(academicYearId ? { academicYearId } : {}),
          ...(sectionId ? { sectionId } : {}),
        },
        orderBy: [{ sectionId: 'asc' }, { subjectName: 'asc' }],
      });
    });
  }

  async deleteTeachingLoad(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const load = await tx.teachingLoad.findFirst({ where: { tenantId, id } });
      if (!load) throw new NotFoundException(`Teaching load '${id}' not found`);
      await tx.teachingLoad.delete({ where: { tenantId_id: { tenantId, id } } });
      return { success: true };
    });
  }
}
