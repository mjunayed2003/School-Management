import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { IdCardsService } from '../../id-cards/services/id-cards.service.js';
import { CertificatesService } from '../../certificates/services/certificates.service.js';

@Injectable()
export class HrCredentialService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Optional()
    @Inject(IdCardsService)
    private readonly idCardsService?: IdCardsService,
    @Optional()
    @Inject(CertificatesService)
    private readonly certificatesService?: CertificatesService,
  ) {}

  async generateStaffIdCard(
    tenantId: string,
    staffProfileId: string,
    validityMonths: number,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      if (!profile.userId) {
        throw new BadRequestException(
          'Staff profile must be linked to a user account to issue an ID card',
        );
      }

      if (this.idCardsService) {
        return this.idCardsService.generateSingleCard(
          tenantId,
          {
            holderType: 'STAFF',
            userId: profile.userId,
            validityMonths: validityMonths || 12,
          },
          principal,
        );
      }

      return {
        message: 'Staff ID card generation recorded',
        staffProfileId: profile.id,
        employeeId: profile.employeeId,
      };
    });
  }

  async generateExperienceCertificate(
    tenantId: string,
    staffProfileId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_EXPERIENCE_CERTIFICATE_ISSUED',
        entityType: 'HrStaffProfile',
        entityId: profile.id,
        newValues: { employeeId: profile.employeeId, designation: profile.designation },
      });

      return {
        message: 'Staff experience certificate issued',
        staffProfileId: profile.id,
        employeeId: profile.employeeId,
        designation: profile.designation,
        department: profile.department,
        joiningDate: profile.joiningDate.toISOString().split('T')[0],
      };
    });
  }
}
