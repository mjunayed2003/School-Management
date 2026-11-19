import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { CreateRegistrationWindowDto } from '../dto/course-registration.dto.js';

@Injectable()
export class RegistrationWindowService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async createRegistrationWindow(tenantId: string, dto: CreateRegistrationWindowDto) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.registrationWindow.findUnique({
        where: {
          tenantId_academicYearId_termCode: {
            tenantId,
            academicYearId: dto.academicYearId,
            termCode: dto.termCode.trim().toUpperCase(),
          },
        },
      });

      if (existing) {
        throw new ConflictException(
          `Registration window for term ${dto.termCode} in this academic year already exists`,
        );
      }

      return tx.registrationWindow.create({
        data: {
          tenantId,
          academicYearId: dto.academicYearId,
          termCode: dto.termCode.trim().toUpperCase(),
          title: dto.title.trim(),
          startDate: new Date(dto.startDate),
          endDate: new Date(dto.endDate),
          addDropDeadline: new Date(dto.addDropDeadline),
          checkDuesCleared: dto.checkDuesCleared ?? true,
          allowLateRegistration: dto.allowLateRegistration ?? false,
          status: 'OPEN',
        },
      });
    });
  }

  async getActiveWindow(tenantId: string, termCode: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const window = await tx.registrationWindow.findFirst({
        where: {
          tenantId,
          termCode: termCode.trim().toUpperCase(),
          status: 'OPEN',
        },
      });

      if (!window) {
        throw new NotFoundException(`No active registration window found for term ${termCode}`);
      }

      return window;
    });
  }

  async listWindows(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.registrationWindow.findMany({
        where: { tenantId },
        orderBy: { startDate: 'desc' },
      });
    });
  }
}
