import { Injectable, Inject } from '@nestjs/common';
import { ScholarshipsService } from './services/scholarships.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { ScholarshipApplicationStatus } from '@prisma/client';

@Injectable()
export class ScholarshipsPublicService {
  constructor(
    @Inject(ScholarshipsService)
    private readonly scholarshipsService: ScholarshipsService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Returns active approved scholarships for a student in an academic year.
   */
  async getStudentScholarships(
    tenantId: string,
    studentId: string,
    academicYearId: string,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.scholarshipApplication.findMany({
        where: {
          tenantId,
          studentId,
          academicYearId,
          status: ScholarshipApplicationStatus.APPROVED,
        },
        include: { scheme: true },
      });
    });
  }
}
