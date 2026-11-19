import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { CipherService } from '../../core/security/cipher.service.js';

export interface TeacherSalarySummary {
  teacherId: string;
  baseSalaryMinorUnits: number;
  paymentMethod: string;
  isActive: boolean;
}

export interface PayrollPublicService {
  getTeacherSalarySummary(
    tenantId: string,
    teacherId: string,
  ): Promise<TeacherSalarySummary | null>;
}

@Injectable()
export class PayrollPublicServiceImpl implements PayrollPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
  ) {}

  async getTeacherSalarySummary(
    tenantId: string,
    teacherId: string,
  ): Promise<TeacherSalarySummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const assignment = await tx.employeeSalaryAssignment.findFirst({
        where: { tenantId, teacherId, isActive: true },
        orderBy: { effectiveFrom: 'desc' },
      });

      if (!assignment) return null;

      const baseSalary = parseInt(this.cipherService.decrypt(assignment.baseSalaryCipher), 10);
      return {
        teacherId: assignment.teacherId,
        baseSalaryMinorUnits: baseSalary,
        paymentMethod: assignment.paymentMethod,
        isActive: assignment.isActive,
      };
    });
  }
}
