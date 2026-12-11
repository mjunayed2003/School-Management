import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { SetTeacherAvailabilityDto } from '../dto/teacher-availability.dto.js';

@Injectable()
export class TeacherAvailabilityService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async setAvailability(tenantId: string, dto: SetTeacherAvailabilityDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.teacherAvailability.findFirst({
        where: {
          tenantId,
          teacherId: dto.teacherId,
          dayOfWeek: dto.dayOfWeek,
          periodId: dto.periodId ?? null,
        },
      });

      if (existing) {
        return tx.teacherAvailability.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            isAvailable: dto.isAvailable,
            reason: dto.reason ?? null,
          },
        });
      }

      return tx.teacherAvailability.create({
        data: {
          tenantId,
          teacherId: dto.teacherId,
          dayOfWeek: dto.dayOfWeek,
          periodId: dto.periodId ?? null,
          isAvailable: dto.isAvailable,
          reason: dto.reason ?? null,
        },
      });
    });
  }

  async listTeacherAvailabilities(tenantId: string, teacherId?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.teacherAvailability.findMany({
        where: {
          tenantId,
          ...(teacherId ? { teacherId } : {}),
        },
        orderBy: [{ teacherId: 'asc' }, { dayOfWeek: 'asc' }],
      });
    });
  }

  async isTeacherAvailable(
    tenantId: string,
    teacherId: string,
    dayOfWeek: string,
    periodId: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      // Check full day unavailability or specific period unavailability
      const unavail = await tx.teacherAvailability.findFirst({
        where: {
          tenantId,
          teacherId,
          dayOfWeek,
          isAvailable: false,
          OR: [{ periodId: null }, { periodId }],
        },
      });
      return !unavail;
    });
  }

  async deleteAvailability(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const rule = await tx.teacherAvailability.findFirst({ where: { tenantId, id } });
      if (!rule) throw new NotFoundException(`Availability rule '${id}' not found`);
      await tx.teacherAvailability.delete({ where: { tenantId_id: { tenantId, id } } });
      return { success: true };
    });
  }
}
