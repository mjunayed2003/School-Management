import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

@Injectable()
export class WelfareRetentionService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
  ) {}

  /**
   * Executes retention policy cleanup: anonymizes records past the anonymization threshold,
   * and hard-deletes records past the hard-delete threshold.
   */
  async runRetentionCleanup(tenantId: string, principal?: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const policy = await tx.welfareRetentionPolicy.findUnique({
        where: { tenantId },
      });

      const anonymizeYears = policy?.anonymizeAfterYears ?? 5;
      const hardDeleteYears = policy?.hardDeleteAfterYears ?? 10;

      const now = new Date();
      const anonymizeThreshold = new Date(now);
      anonymizeThreshold.setFullYear(now.getFullYear() - anonymizeYears);

      const hardDeleteThreshold = new Date(now);
      hardDeleteThreshold.setFullYear(now.getFullYear() - hardDeleteYears);

      const anonymizedPlaceholder = this.fieldEncryption.encryptField(
        '[ANONYMIZED PER RETENTION POLICY]',
      );

      // 1. Anonymize Discipline records older than anonymize threshold
      const disciplineToAnonymize = await tx.disciplineIncident.findMany({
        where: {
          tenantId,
          anonymizedAt: null,
          OR: [
            { deletedAt: { lte: anonymizeThreshold } },
            { incidentDate: { lte: anonymizeThreshold } },
          ],
        },
        select: { id: true },
      });

      for (const item of disciplineToAnonymize) {
        await tx.disciplineIncident.update({
          where: { tenantId_id: { tenantId, id: item.id } },
          data: {
            descriptionEncrypted: anonymizedPlaceholder,
            internalNotesEncrypted: anonymizedPlaceholder,
            actionTaken: '[ANONYMIZED]',
            followUp: null,
            anonymizedAt: now,
          },
        });
      }

      // 2. Anonymize Health records for deleted/inactive students past threshold
      const healthToAnonymize = await tx.studentHealthRecord.findMany({
        where: {
          tenantId,
          anonymizedAt: null,
          deletedAt: { lte: anonymizeThreshold },
        },
        select: { id: true },
      });

      for (const item of healthToAnonymize) {
        await tx.studentHealthRecord.update({
          where: { tenantId_id: { tenantId, id: item.id } },
          data: {
            allergiesEncrypted: anonymizedPlaceholder,
            chronicConditionsEncrypted: anonymizedPlaceholder,
            medicationsEncrypted: anonymizedPlaceholder,
            vaccinationRecordsEncrypted: anonymizedPlaceholder,
            disabilitiesSpecialNeedsEncrypted: anonymizedPlaceholder,
            doctorInfoEncrypted: anonymizedPlaceholder,
            emergencyContactName: '[ANONYMIZED]',
            emergencyContactPhone: null,
            emergencyContactRelation: null,
            anonymizedAt: now,
          },
        });
      }

      // 3. Anonymize Counseling sessions past threshold
      const counselingToAnonymize = await tx.counselingSession.findMany({
        where: {
          tenantId,
          anonymizedAt: null,
          OR: [
            { deletedAt: { lte: anonymizeThreshold } },
            { sessionDate: { lte: anonymizeThreshold } },
          ],
        },
        select: { id: true },
      });

      for (const item of counselingToAnonymize) {
        await tx.counselingSession.update({
          where: { tenantId_id: { tenantId, id: item.id } },
          data: {
            notesEncrypted: anonymizedPlaceholder,
            actionPlanEncrypted: anonymizedPlaceholder,
            sharedSummary: '[ANONYMIZED]',
            anonymizedAt: now,
          },
        });
      }

      // 4. Hard Delete records past hardDelete threshold
      const hardDeletedDiscipline = await tx.disciplineIncident.deleteMany({
        where: {
          tenantId,
          deletedAt: { lte: hardDeleteThreshold },
        },
      });

      const hardDeletedHealth = await tx.studentHealthRecord.deleteMany({
        where: {
          tenantId,
          deletedAt: { lte: hardDeleteThreshold },
        },
      });

      const hardDeletedCounseling = await tx.counselingSession.deleteMany({
        where: {
          tenantId,
          deletedAt: { lte: hardDeleteThreshold },
        },
      });

      // Update policy last run timestamp
      await tx.welfareRetentionPolicy.upsert({
        where: { tenantId },
        create: {
          tenantId,
          lastRunAt: now,
        },
        update: {
          lastRunAt: now,
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'WelfareRetentionPolicy',
          entityId: tenantId,
          action: 'RETENTION_CLEANUP',
          oldValues: null,
          newValues: {
            anonymizedDiscipline: disciplineToAnonymize.length,
            anonymizedHealth: healthToAnonymize.length,
            anonymizedCounseling: counselingToAnonymize.length,
            hardDeletedDiscipline: hardDeletedDiscipline.count,
            hardDeletedHealth: hardDeletedHealth.count,
            hardDeletedCounseling: hardDeletedCounseling.count,
          },
        });
      }

      return {
        anonymizedDisciplineCount: disciplineToAnonymize.length,
        anonymizedHealthCount: healthToAnonymize.length,
        anonymizedCounselingCount: counselingToAnonymize.length,
        hardDeletedDisciplineCount: hardDeletedDiscipline.count,
        hardDeletedHealthCount: hardDeletedHealth.count,
        hardDeletedCounselingCount: hardDeletedCounseling.count,
      };
    });
  }

  /**
   * Executes Right-to-be-Forgotten / approved erasure for a student's welfare data.
   */
  async hardDeleteStudentWelfareData(
    tenantId: string,
    studentId: string,
    reason: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      await tx.disciplineIncident.deleteMany({ where: { tenantId, studentId } });
      await tx.studentHealthRecord.deleteMany({ where: { tenantId, studentId } });
      await tx.healthUpdateRequest.deleteMany({ where: { tenantId, studentId } });
      await tx.counselingSession.deleteMany({ where: { tenantId, studentId } });
      await tx.counselingBreakGlass.deleteMany({ where: { tenantId, studentId } });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'StudentWelfareData',
        entityId: studentId,
        action: 'RIGHT_TO_BE_FORGOTTEN_ERASURE',
        oldValues: null,
        newValues: { reason },
      });

      return { success: true, message: 'All student welfare data permanently erased' };
    });
  }
}
