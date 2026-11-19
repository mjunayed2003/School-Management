import { Inject, Injectable } from '@nestjs/common';
import { CourseRegistrationService } from './services/course-registration.service.js';
import { TenantDbService, type TenantTx } from '../../core/database/tenant-db.service.js';

@Injectable()
export class CourseRegistrationPublicApi {
  constructor(
    @Inject(CourseRegistrationService)
    private readonly registrationService: CourseRegistrationService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async getStudentRegistrations(tenantId: string, studentId: string, termCode?: string) {
    return this.registrationService.listStudentRegistrations(tenantId, studentId, termCode);
  }

  async listRegistrationsByOffering(tenantId: string, courseOfferingId: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.studentCourseRegistration.findMany({
        where: {
          tenantId,
          courseOfferingId,
          status: 'REGISTERED',
        },
      });
    });
  }
}
