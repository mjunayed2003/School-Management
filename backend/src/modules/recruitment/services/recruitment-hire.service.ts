import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { TeachersPublicService } from '../../teachers/teachers.public-api.js';
import type { ConvertHireDto } from '../dto/recruitment-config.dto.js';

@Injectable()
export class RecruitmentHireService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Optional()
    @Inject('TeachersPublicService')
    private readonly teachersService?: TeachersPublicService,
  ) {}

  async convertApplicantToHire(
    tenantId: string,
    applicantId: string,
    dto: ConvertHireDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Fetch applicant
      const applicant = await tx.recruitmentApplicant.findFirst({
        where: { tenantId, id: applicantId },
        include: { jobPost: true },
      });
      if (!applicant) {
        throw new NotFoundException('Applicant not found');
      }

      if (applicant.stage === 'HIRED') {
        throw new BadRequestException('Applicant is already hired');
      }

      // 2. Check employeeId uniqueness
      const existingProfile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, employeeId: dto.employeeId },
      });
      if (existingProfile) {
        throw new BadRequestException(`Employee ID '${dto.employeeId}' is already in use`);
      }

      const rawPhone = this.fieldEncryption.decryptField(applicant.phoneCipher);

      // 3. If teacher role requested, create Teacher profile via public-api or db
      let teacherId: string | null = null;
      if (dto.isTeacher && this.teachersService) {
        const teacher = await this.teachersService.createTeacher(
          tenantId,
          {
            nameBn: applicant.jobPost.titleBn ?? applicant.name,
            nameEn: applicant.name,
            designation: applicant.jobPost.designation,
            subjects: dto.subjects && dto.subjects.length > 0 ? dto.subjects : ['General'],
            qualification: dto.qualification ?? applicant.highestQualification,
            joiningDate: dto.joiningDate,
            phone: rawPhone,
            email: applicant.email,
          },
          principal,
        );
        teacherId = teacher.id;
      }

      // 4. Create HR Staff Profile
      const staffProfile = await tx.hrStaffProfile.create({
        data: {
          tenantId,
          teacherId,
          employeeId: dto.employeeId,
          employmentType: dto.employmentType,
          department: applicant.jobPost.department,
          designation: applicant.jobPost.designation,
          joiningDate: new Date(dto.joiningDate),
          status: 'ACTIVE',
          workEmail: applicant.email,
          workPhone: rawPhone,
        },
      });

      // 5. Create initial JOINING service record
      await tx.hrServiceRecord.create({
        data: {
          tenantId,
          staffProfileId: staffProfile.id,
          recordType: 'JOINING',
          effectiveDate: new Date(dto.joiningDate),
          newDesignation: applicant.jobPost.designation,
          newDepartment: applicant.jobPost.department,
          reason: `Hired from recruitment pipeline (Applicant #${applicant.applicantNumber})`,
          approvedById: principal.userId,
        },
      });

      // 6. Update applicant status atomically
      await tx.recruitmentApplicant.update({
        where: { tenantId_id: { tenantId, id: applicantId } },
        data: {
          stage: 'HIRED',
          hiredStaffProfileId: staffProfile.id,
          hiredAt: new Date(),
        },
      });

      // 7. Decrement job post vacancy count if positive
      if (applicant.jobPost.vacancyCount > 0) {
        await tx.recruitmentJobPost.update({
          where: { tenantId_id: { tenantId, id: applicant.jobPostId } },
          data: { vacancyCount: { decrement: 1 } },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'RECRUITMENT_APPLICANT_CONVERTED_TO_HIRE',
        entityType: 'RecruitmentApplicant',
        entityId: applicant.id,
        newValues: {
          employeeId: staffProfile.employeeId,
          staffProfileId: staffProfile.id,
          teacherId,
        },
      });

      return {
        message: 'Applicant successfully converted to staff hire',
        applicantId: applicant.id,
        staffProfileId: staffProfile.id,
        employeeId: staffProfile.employeeId,
        teacherId,
      };
    });
  }
}
