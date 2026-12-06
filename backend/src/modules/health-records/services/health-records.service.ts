import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { WelfareAccessLoggerService } from '../../welfare-common/services/welfare-access-logger.service.js';
import type {
  RequestHealthUpdateDto,
  ReviewHealthUpdateDto,
  UpsertHealthRecordDto,
} from '../dto/health.dto.js';
import type { EmergencyHealthSummary, StudentHealthRecordDetail } from '../health.types.js';

const ADMIN_AND_HEALTH_STAFF = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'NURSE',
  'HEALTH_OFFICER',
]);

@Injectable()
export class HealthRecordsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(WelfareAccessLoggerService)
    private readonly accessLogger: WelfareAccessLoggerService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
  ) {}

  /**
   * Retrieves full student health record.
   * STRICT ACCESS: Only Principal, Vice-Principal, Nurse/Health Officer, or the student's guardian.
   * Teachers (including class teachers) are DENIED full health access.
   */
  async getHealthRecord(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
    reasonCode = 'CARE',
    ipAddress?: string,
    userAgent?: string,
  ): Promise<StudentHealthRecordDetail> {
    const role = (principal.role ?? '').toUpperCase();
    const isHealthStaff = ADMIN_AND_HEALTH_STAFF.has(role);

    if (!isHealthStaff) {
      if (role === 'GUARDIAN') {
        const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          studentId,
        );
        if (!linked.includes(principal.userId)) {
          throw new ForbiddenException(
            'Access denied: You can only view health records of your linked child',
          );
        }
      } else {
        throw new ForbiddenException(
          'Access denied: Full health records are restricted to designated health staff',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const record = await tx.studentHealthRecord.findUnique({
        where: { tenantId_studentId: { tenantId, studentId } },
      });

      if (!record || record.deletedAt !== null) {
        throw new NotFoundException('Health record not found');
      }

      // Log every read to dedicated welfare access log
      await this.accessLogger.logAccess({
        tenantId,
        studentId,
        module: 'HEALTH',
        action: 'READ',
        recordId: record.id,
        reasonCode,
        principal,
        ipAddress,
        userAgent,
      });

      // Decrypt sensitive fields
      const decrypt = (val: string | null) => (val ? this.fieldEncryption.decryptField(val) : null);

      return {
        id: record.id,
        studentId: record.studentId,
        allergies: decrypt(record.allergiesEncrypted),
        chronicConditions: decrypt(record.chronicConditionsEncrypted),
        medications: decrypt(record.medicationsEncrypted),
        vaccinationRecords: decrypt(record.vaccinationRecordsEncrypted),
        disabilitiesSpecialNeeds: decrypt(record.disabilitiesSpecialNeedsEncrypted),
        doctorInfo: decrypt(record.doctorInfoEncrypted),
        bloodGroup: record.bloodGroup,
        emergencyContactName: record.emergencyContactName,
        emergencyContactPhone: record.emergencyContactPhone,
        emergencyContactRelation: record.emergencyContactRelation,
        updatedAt: record.updatedAt.toISOString(),
      };
    });
  }

  /**
   * Emergency Summary View:
   * Optimized for fast triage during a campus medical incident.
   * Class teachers can view ONLY allergies and emergency contacts for students in their section.
   */
  async getEmergencySummary(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<EmergencyHealthSummary> {
    const role = (principal.role ?? '').toUpperCase();
    const isHealthStaff = ADMIN_AND_HEALTH_STAFF.has(role);

    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: studentId } },
        select: { id: true, nameBn: true, nameEn: true, currentSectionId: true },
      });

      if (!student) {
        throw new NotFoundException('Student not found');
      }

      if (!isHealthStaff) {
        if (role === 'CLASS_TEACHER') {
          let isClassTeacher = false;
          if (student.currentSectionId) {
            const section = await tx.section.findUnique({
              where: { tenantId_id: { tenantId, id: student.currentSectionId } },
            });
            if (section?.classTeacherId === principal.userId) {
              isClassTeacher = true;
            }
          }
          if (!isClassTeacher) {
            throw new ForbiddenException(
              'Access denied: You can only view emergency health summaries for students in your class section',
            );
          }
        } else if (role === 'GUARDIAN') {
          const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            studentId,
          );
          if (!linked.includes(principal.userId)) {
            throw new ForbiddenException('Access denied: You can only view your linked child');
          }
        } else {
          throw new ForbiddenException('Access denied to emergency health summary');
        }
      }

      const record = await tx.studentHealthRecord.findUnique({
        where: { tenantId_studentId: { tenantId, studentId } },
      });

      // Still access-logged in welfare access logs
      await this.accessLogger.logAccess({
        tenantId,
        studentId,
        module: 'HEALTH',
        action: 'EMERGENCY_READ',
        recordId: record?.id || studentId,
        reasonCode: 'EMERGENCY',
        principal,
        ipAddress,
        userAgent,
      });

      if (!record || record.deletedAt !== null) {
        return {
          studentId,
          studentName: student.nameBn || student.nameEn,
          allergies: 'No health record on file',
          bloodGroup: null,
          emergencyContactName: null,
          emergencyContactPhone: null,
          emergencyContactRelation: null,
        };
      }

      const allergies = record.allergiesEncrypted
        ? this.fieldEncryption.decryptField(record.allergiesEncrypted)
        : null;

      return {
        studentId,
        studentName: student.nameBn || student.nameEn,
        allergies,
        bloodGroup: record.bloodGroup,
        emergencyContactName: record.emergencyContactName,
        emergencyContactPhone: record.emergencyContactPhone,
        emergencyContactRelation: record.emergencyContactRelation,
      };
    });
  }

  /**
   * Upserts health record by designated health staff.
   */
  async upsertHealthRecord(
    tenantId: string,
    studentId: string,
    dto: UpsertHealthRecordDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentById(tenantId, studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const encrypt = (val?: string) => (val ? this.fieldEncryption.encryptField(val) : null);

      const record = await tx.studentHealthRecord.upsert({
        where: { tenantId_studentId: { tenantId, studentId } },
        create: {
          tenantId,
          studentId,
          allergiesEncrypted: encrypt(dto.allergies),
          chronicConditionsEncrypted: encrypt(dto.chronicConditions),
          medicationsEncrypted: encrypt(dto.medications),
          vaccinationRecordsEncrypted: encrypt(dto.vaccinationRecords),
          disabilitiesSpecialNeedsEncrypted: encrypt(dto.disabilitiesSpecialNeeds),
          doctorInfoEncrypted: encrypt(dto.doctorInfo),
          bloodGroup: dto.bloodGroup ?? null,
          emergencyContactName: dto.emergencyContactName ?? null,
          emergencyContactPhone: dto.emergencyContactPhone ?? null,
          emergencyContactRelation: dto.emergencyContactRelation ?? null,
          lastUpdatedById: principal.userId,
        },
        update: {
          ...(dto.allergies !== undefined && { allergiesEncrypted: encrypt(dto.allergies) }),
          ...(dto.chronicConditions !== undefined && {
            chronicConditionsEncrypted: encrypt(dto.chronicConditions),
          }),
          ...(dto.medications !== undefined && { medicationsEncrypted: encrypt(dto.medications) }),
          ...(dto.vaccinationRecords !== undefined && {
            vaccinationRecordsEncrypted: encrypt(dto.vaccinationRecords),
          }),
          ...(dto.disabilitiesSpecialNeeds !== undefined && {
            disabilitiesSpecialNeedsEncrypted: encrypt(dto.disabilitiesSpecialNeeds),
          }),
          ...(dto.doctorInfo !== undefined && { doctorInfoEncrypted: encrypt(dto.doctorInfo) }),
          ...(dto.bloodGroup !== undefined && { bloodGroup: dto.bloodGroup }),
          ...(dto.emergencyContactName !== undefined && {
            emergencyContactName: dto.emergencyContactName,
          }),
          ...(dto.emergencyContactPhone !== undefined && {
            emergencyContactPhone: dto.emergencyContactPhone,
          }),
          ...(dto.emergencyContactRelation !== undefined && {
            emergencyContactRelation: dto.emergencyContactRelation,
          }),
          lastUpdatedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'StudentHealthRecord',
        entityId: record.id,
        action: 'UPSERT',
        oldValues: null,
        newValues: { studentId },
      });

      return {
        id: record.id,
        studentId: record.studentId,
        message: 'Health record saved successfully',
      };
    });
  }

  /**
   * Guardian requests update to their child's health record.
   * Proposed changes are stored encrypted pending staff review.
   */
  async submitGuardianUpdateRequest(
    tenantId: string,
    studentId: string,
    dto: RequestHealthUpdateDto,
    principal: AuthenticatedPrincipal,
  ) {
    const linked = await this.studentsService.getLinkedGuardianIdsForStudent(tenantId, studentId);
    if (!linked.includes(principal.userId)) {
      throw new ForbiddenException(
        'Access denied: You can only submit health updates for your linked child',
      );
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const serialized = JSON.stringify(dto.proposedChanges);
      const proposedChangesEncrypted = this.fieldEncryption.encryptField(serialized);

      const request = await tx.healthUpdateRequest.create({
        data: {
          tenantId,
          studentId,
          requestedById: principal.userId,
          proposedChangesEncrypted,
          status: 'PENDING',
          reviewNotes: dto.reason ?? null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HealthUpdateRequest',
        entityId: request.id,
        action: 'CREATE',
        oldValues: null,
        newValues: { studentId, status: 'PENDING' },
      });

      return {
        id: request.id,
        studentId: request.studentId,
        status: request.status,
        message: 'Health update request submitted for staff approval',
      };
    });
  }

  /**
   * Lists guardian health update requests for designated health staff review.
   */
  async listUpdateRequests(tenantId: string, status?: string, limit = 50) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const where: Prisma.HealthUpdateRequestWhereInput = { tenantId };
      if (status && ['PENDING', 'APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
        where.status = status.toUpperCase() as 'PENDING' | 'APPROVED' | 'REJECTED';
      }

      const records = await tx.healthUpdateRequest.findMany({
        where,
        include: {
          student: { select: { id: true, nameBn: true, nameEn: true } },
          requestedBy: { select: { fullName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: Math.min(100, Math.max(1, limit)),
      });

      return records.map((r) => {
        let proposedChanges: Record<string, unknown> = {};
        try {
          proposedChanges = JSON.parse(
            this.fieldEncryption.decryptField(r.proposedChangesEncrypted),
          ) as Record<string, unknown>;
        } catch {
          proposedChanges = {};
        }

        return {
          id: r.id,
          studentId: r.studentId,
          studentName: r.student.nameBn || r.student.nameEn,
          requestedByName: r.requestedBy.fullName,
          proposedChanges,
          status: r.status,
          reviewNotes: r.reviewNotes,
          createdAt: r.createdAt.toISOString(),
        };
      });
    });
  }

  /**
   * Designated health staff reviews and approves/rejects guardian update request.
   */
  async reviewUpdateRequest(
    tenantId: string,
    requestId: string,
    dto: ReviewHealthUpdateDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const request = await tx.healthUpdateRequest.findUnique({
        where: { tenantId_id: { tenantId, id: requestId } },
      });

      if (!request) {
        throw new NotFoundException('Health update request not found');
      }

      if (request.status !== 'PENDING') {
        throw new BadRequestException(`Request has already been ${request.status}`);
      }

      // If approved, merge proposed changes into health record
      if (dto.status === 'APPROVED') {
        const decryptedJson = this.fieldEncryption.decryptField(request.proposedChangesEncrypted);
        const proposed = JSON.parse(decryptedJson) as UpsertHealthRecordDto;

        const encrypt = (val?: string) => (val ? this.fieldEncryption.encryptField(val) : null);

        await tx.studentHealthRecord.upsert({
          where: { tenantId_studentId: { tenantId, studentId: request.studentId } },
          create: {
            tenantId,
            studentId: request.studentId,
            allergiesEncrypted: encrypt(proposed.allergies),
            chronicConditionsEncrypted: encrypt(proposed.chronicConditions),
            medicationsEncrypted: encrypt(proposed.medications),
            vaccinationRecordsEncrypted: encrypt(proposed.vaccinationRecords),
            disabilitiesSpecialNeedsEncrypted: encrypt(proposed.disabilitiesSpecialNeeds),
            doctorInfoEncrypted: encrypt(proposed.doctorInfo),
            bloodGroup: proposed.bloodGroup ?? null,
            emergencyContactName: proposed.emergencyContactName ?? null,
            emergencyContactPhone: proposed.emergencyContactPhone ?? null,
            emergencyContactRelation: proposed.emergencyContactRelation ?? null,
            lastUpdatedById: principal.userId,
          },
          update: {
            ...(proposed.allergies !== undefined && {
              allergiesEncrypted: encrypt(proposed.allergies),
            }),
            ...(proposed.chronicConditions !== undefined && {
              chronicConditionsEncrypted: encrypt(proposed.chronicConditions),
            }),
            ...(proposed.medications !== undefined && {
              medicationsEncrypted: encrypt(proposed.medications),
            }),
            ...(proposed.vaccinationRecords !== undefined && {
              vaccinationRecordsEncrypted: encrypt(proposed.vaccinationRecords),
            }),
            ...(proposed.disabilitiesSpecialNeeds !== undefined && {
              disabilitiesSpecialNeedsEncrypted: encrypt(proposed.disabilitiesSpecialNeeds),
            }),
            ...(proposed.doctorInfo !== undefined && {
              doctorInfoEncrypted: encrypt(proposed.doctorInfo),
            }),
            ...(proposed.bloodGroup !== undefined && { bloodGroup: proposed.bloodGroup }),
            ...(proposed.emergencyContactName !== undefined && {
              emergencyContactName: proposed.emergencyContactName,
            }),
            ...(proposed.emergencyContactPhone !== undefined && {
              emergencyContactPhone: proposed.emergencyContactPhone,
            }),
            ...(proposed.emergencyContactRelation !== undefined && {
              emergencyContactRelation: proposed.emergencyContactRelation,
            }),
            lastUpdatedById: principal.userId,
          },
        });
      }

      const updated = await tx.healthUpdateRequest.update({
        where: { tenantId_id: { tenantId, id: request.id } },
        data: {
          status: dto.status,
          reviewedById: principal.userId,
          reviewedAt: new Date(),
          reviewNotes: dto.reviewNotes ?? request.reviewNotes,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'HealthUpdateRequest',
        entityId: request.id,
        action: 'UPDATE',
        oldValues: { status: request.status },
        newValues: { status: dto.status, reviewNotes: dto.reviewNotes },
      });

      return {
        id: updated.id,
        studentId: updated.studentId,
        status: updated.status,
        message: `Health update request ${dto.status.toLowerCase()}`,
      };
    });
  }
}
