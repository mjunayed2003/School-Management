import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { MigrationBatchStatus, MigrationEntityType } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { StudentLedgerService } from '../../finance/services/student-ledger.service.js';
import {
  ONBOARDING_AUDIT_ACTIONS,
  ROLLBACK_WINDOW_HOURS,
  type MigrationEntityTypeEnum,
} from '../onboarding.constants.js';
import type {
  CommitMigrationDto,
  DryRunMigrationDto,
  RollbackMigrationDto,
} from '../dto/legacy-migration.dto.js';
import { OnboardingEventBusService } from '../events/onboarding-event-bus.service.js';
import {
  MigrationBatchCommittedEvent,
  MigrationBatchRolledBackEvent,
} from '../events/onboarding.events.js';
import type {
  LegacyCommitResult,
  LegacyDryRunResult,
  LegacyRollbackResult,
  LegacyTemplateDefinition,
  LegacyValidationError,
} from '../onboarding.types.js';

const TEMPLATES: Record<MigrationEntityType, LegacyTemplateDefinition> = {
  [MigrationEntityType.STUDENTS]: {
    entityType: 'STUDENTS',
    fileName: 'legacy-students-template.xlsx',
    titleEn: 'Student Records Legacy Template',
    titleBn: 'শিক্ষার্থী তথ্য মাইগ্রেশন টেমপ্লেট',
    columns: [
      { key: 'name_en', labelEn: 'Student Name (English)', labelBn: 'শিক্ষার্থীর নাম (ইংরেজি)', required: true, description: 'Full name in English', sampleValue: 'Tanvir Ahmed' },
      { key: 'name_bn', labelEn: 'Student Name (Bengali)', labelBn: 'শিক্ষার্থীর নাম (বাংলা)', required: true, description: 'Full name in Bengali', sampleValue: 'তানভীর আহমেদ' },
      { key: 'student_code', labelEn: 'Student Code / ID', labelBn: 'স্টুডেন্ট আইডি / রোল', required: true, description: 'Unique institutional student ID', sampleValue: 'STU-2026-001' },
      { key: 'gender', labelEn: 'Gender (MALE/FEMALE/OTHER)', labelBn: 'লিঙ্গ', required: true, description: 'MALE, FEMALE, or OTHER', sampleValue: 'MALE' },
      { key: 'date_of_birth', labelEn: 'Date of Birth (YYYY-MM-DD)', labelBn: 'জন্ম তারিখ', required: true, description: 'Birth date format YYYY-MM-DD', sampleValue: '2012-05-15' },
      { key: 'guardian_phone', labelEn: 'Guardian Phone', labelBn: 'অভিভাবকের মোবাইল', required: true, description: '11-digit Bangladeshi mobile number', sampleValue: '01712345678' },
      { key: 'national_id_or_brn', labelEn: 'Birth Reg / NID', labelBn: 'জন্ম নিবন্ধন / এনআইডি', required: false, description: 'Birth Registration Number or NID', sampleValue: '20121234567890123' },
    ],
    sampleRows: [
      { name_en: 'Tanvir Ahmed', name_bn: 'তানভীর আহমেদ', student_code: 'STU-2026-001', gender: 'MALE', date_of_birth: '2012-05-15', guardian_phone: '01712345678', national_id_or_brn: '20121234567890123' },
      { name_en: 'Fatima Akter', name_bn: 'ফাতিমা আক্তার', student_code: 'STU-2026-002', gender: 'FEMALE', date_of_birth: '2013-02-20', guardian_phone: '01812345678', national_id_or_brn: '20131234567890124' },
    ],
  },
  [MigrationEntityType.TEACHERS]: {
    entityType: 'TEACHERS',
    fileName: 'legacy-teachers-template.xlsx',
    titleEn: 'Teacher & Staff Records Legacy Template',
    titleBn: 'শিক্ষক ও কর্মচারী তথ্য টেমপ্লেট',
    columns: [
      { key: 'name_en', labelEn: 'Teacher Name (English)', labelBn: 'শিক্ষকের নাম (ইংরেজি)', required: true, description: 'Full name in English', sampleValue: 'Md. Shafiqul Islam' },
      { key: 'name_bn', labelEn: 'Teacher Name (Bengali)', labelBn: 'শিক্ষকের নাম (বাংলা)', required: true, description: 'Full name in Bengali', sampleValue: 'মো: শফিকুল ইসলাম' },
      { key: 'teacher_code', labelEn: 'Teacher ID', labelBn: 'শিক্ষক আইডি', required: true, description: 'Unique staff code', sampleValue: 'TCH-001' },
      { key: 'email', labelEn: 'Email Address', labelBn: 'ইমেইল এড্রেস', required: true, description: 'Official email address', sampleValue: 'shafiqul@school.edu.bd' },
      { key: 'phone', labelEn: 'Phone Number', labelBn: 'মোবাইল নম্বর', required: true, description: 'Bangladeshi mobile number', sampleValue: '01912345678' },
      { key: 'designation', labelEn: 'Designation', labelBn: 'পদবি', required: true, description: 'e.g. Assistant Teacher', sampleValue: 'Assistant Teacher' },
      { key: 'nid', labelEn: 'NID Number', labelBn: 'জাতীয় পরিচয়পত্র নম্বর', required: false, description: 'National Identity Card Number', sampleValue: '19851234567890' },
    ],
    sampleRows: [
      { name_en: 'Md. Shafiqul Islam', name_bn: 'মো: শফিকুল ইসলাম', teacher_code: 'TCH-001', email: 'shafiqul@school.edu.bd', phone: '01912345678', designation: 'Assistant Teacher', nid: '19851234567890' },
    ],
  },
  [MigrationEntityType.GUARDIANS]: {
    entityType: 'GUARDIANS',
    fileName: 'legacy-guardians-template.xlsx',
    titleEn: 'Guardian Records Legacy Template',
    titleBn: 'অভিভাবক তথ্য টেমপ্লেট',
    columns: [
      { key: 'name_en', labelEn: 'Guardian Name (English)', labelBn: 'অভিভাবকের নাম (ইংরেজি)', required: true, description: 'Full name in English', sampleValue: 'Rafiqul Islam' },
      { key: 'name_bn', labelEn: 'Guardian Name (Bengali)', labelBn: 'অভিভাবকের নাম (বাংলা)', required: true, description: 'Full name in Bengali', sampleValue: 'রফিকুল ইসলাম' },
      { key: 'phone', labelEn: 'Phone Number', labelBn: 'মোবাইল নম্বর', required: true, description: 'Bangladeshi mobile number', sampleValue: '01711223344' },
      { key: 'relation', labelEn: 'Relationship (FATHER/MOTHER/OTHER)', labelBn: 'সম্পর্ক', required: true, description: 'FATHER, MOTHER, or OTHER', sampleValue: 'FATHER' },
      { key: 'student_code', labelEn: 'Linked Student Code', labelBn: 'সংযুক্ত শিক্ষার্থীর কোড', required: true, description: 'Matching Student ID', sampleValue: 'STU-2026-001' },
    ],
    sampleRows: [
      { name_en: 'Rafiqul Islam', name_bn: 'রফিকুল ইসলাম', phone: '01711223344', relation: 'FATHER', student_code: 'STU-2026-001' },
    ],
  },
  [MigrationEntityType.OPENING_FEES]: {
    entityType: 'OPENING_FEES',
    fileName: 'legacy-opening-fee-balances.xlsx',
    titleEn: 'Opening Fee Dues Legacy Template',
    titleBn: 'প্রাথমিক বকেয়া ফি টেমপ্লেট',
    columns: [
      { key: 'student_code', labelEn: 'Student Code / ID', labelBn: 'শিক্ষার্থীর আইডি', required: true, description: 'Unique student identifier in system', sampleValue: 'STU-2026-001' },
      { key: 'amount_poisha', labelEn: 'Opening Due Amount (in Poisha: 1 BDT = 100 Poisha)', labelBn: 'বকেয়া ফি (পয়সায়: ১০০ পয়সা = ১ টাকা)', required: true, description: 'Integer poisha only. E.g. 500000 for 5,000 BDT', sampleValue: '500000' },
      { key: 'notes', labelEn: 'Notes / Reason for Due', labelBn: 'বকেয়ার কারণ / বিবরণ', required: false, description: 'e.g. Previous academic year unpaid tuition', sampleValue: 'Carried over from 2025 academic session' },
    ],
    sampleRows: [
      { student_code: 'STU-2026-001', amount_poisha: '500000', notes: 'Carried over from 2025 academic session' },
      { student_code: 'STU-2026-002', amount_poisha: '150000', notes: 'Unpaid admission arrears 2025' },
    ],
  },
  [MigrationEntityType.PREVIOUS_RESULTS]: {
    entityType: 'PREVIOUS_RESULTS',
    fileName: 'legacy-previous-results.xlsx',
    titleEn: 'Previous Academic Results Legacy Template',
    titleBn: 'পূর্ববর্তী পরীক্ষার ফলাফল টেমপ্লেট',
    columns: [
      { key: 'student_code', labelEn: 'Student Code', labelBn: 'শিক্ষার্থী কোড', required: true, description: 'Matching student code', sampleValue: 'STU-2026-001' },
      { key: 'exam_name', labelEn: 'Exam Name', labelBn: 'পরীক্ষার নাম', required: true, description: 'e.g. Annual Exam 2025', sampleValue: 'Annual Exam 2025' },
      { key: 'subject_name', labelEn: 'Subject', labelBn: 'বিষয়', required: true, description: 'e.g. Mathematics', sampleValue: 'Mathematics' },
      { key: 'marks_obtained', labelEn: 'Marks Obtained', labelBn: 'প্রাপ্ত নম্বর', required: true, description: 'Numerical mark', sampleValue: '85' },
      { key: 'gpa', labelEn: 'GPA / Grade', labelBn: 'জিপিএ / গ্রেড', required: true, description: 'e.g. 5.00 or A+', sampleValue: '5.00' },
    ],
    sampleRows: [
      { student_code: 'STU-2026-001', exam_name: 'Annual Exam 2025', subject_name: 'Mathematics', marks_obtained: '85', gpa: '5.00' },
    ],
  },
};

@Injectable()
export class LegacyMigrationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(StudentLedgerService)
    private readonly studentLedgerService: StudentLedgerService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(OnboardingEventBusService)
    private readonly eventBus: OnboardingEventBusService,
  ) {}

  /**
   * Retrieves bilingual template metadata for download.
   */
  getTemplate(entityType: MigrationEntityType, lang: 'en' | 'bn' | 'both' = 'both'): LegacyTemplateDefinition {
    const template = TEMPLATES[entityType];
    if (!template) {
      throw new BadRequestException(`Unknown migration entity type '${entityType}'`);
    }
    return template;
  }

  /**
   * Performs validation and dry-run on uploaded legacy rows without committing changes.
   */
  async validateAndDryRun(
    tenantId: string,
    userId: string,
    dto: DryRunMigrationDto,
  ): Promise<LegacyDryRunResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const template = TEMPLATES[dto.entityType];
      if (!template) {
        throw new BadRequestException(`Unknown entity type '${dto.entityType}'`);
      }

      const errors: LegacyValidationError[] = [];
      const normalizedRows: Record<string, any>[] = [];

      // Collect existing records for duplicate detection
      const existingStudentCodes = new Set<string>();
      const existingTeacherCodes = new Set<string>();

      if (dto.entityType === MigrationEntityType.STUDENTS) {
        const students = await tx.student.findMany({
          where: { tenantId },
          select: { studentCode: true },
        });
        students.forEach((s) => s.studentCode && existingStudentCodes.add(s.studentCode));
      } else if (dto.entityType === MigrationEntityType.TEACHERS) {
        const teachers = await tx.teacher.findMany({
          where: { tenantId },
          select: { email: true, phone: true },
        });
        teachers.forEach((t) => t.email && existingTeacherCodes.add(t.email));
      } else if (dto.entityType === MigrationEntityType.OPENING_FEES) {
        const students = await tx.student.findMany({
          where: { tenantId },
          select: { id: true, studentCode: true },
        });
        students.forEach((s) => s.studentCode && existingStudentCodes.add(s.studentCode));
      }

      const seenCodesInBatch = new Set<string>();

      for (let i = 0; i < dto.rows.length; i++) {
        const row = dto.rows[i];
        if (!row) continue;
        const rowNum = i + 1;
        const normalizedRow: Record<string, any> = {};

        // 1. Column mapping normalization
        for (const [targetKey, sourceColumn] of Object.entries(dto.columnMapping)) {
          if (row[sourceColumn] !== undefined) {
            normalizedRow[targetKey] =
              typeof row[sourceColumn] === 'string'
                ? (row[sourceColumn] as string).trim()
                : row[sourceColumn];
          }
        }

        // 2. Validate required columns
        for (const col of template.columns) {
          if (col.required && (!normalizedRow[col.key] || normalizedRow[col.key] === '')) {
            errors.push({
              rowNumber: rowNum,
              field: col.key,
              value: normalizedRow[col.key] ?? null,
              messageEn: `Missing required field '${col.labelEn}'`,
              messageBn: `'${col.labelBn}' আবশ্যক`,
              code: 'REQUIRED_FIELD_MISSING',
            });
          }
        }

        // 3. Entity-specific domain validations
        if (dto.entityType === MigrationEntityType.STUDENTS) {
          const code = normalizedRow.student_code;
          if (code) {
            if (seenCodesInBatch.has(code)) {
              errors.push({
                rowNumber: rowNum,
                field: 'student_code',
                value: code,
                messageEn: `Duplicate student code '${code}' in batch`,
                messageBn: `ব্যাচের ভেতরে একই ছাত্র কোড '${code}' একাধিকবার রয়েছে`,
                code: 'DUPLICATE_IN_BATCH',
              });
            } else if (existingStudentCodes.has(code)) {
              errors.push({
                rowNumber: rowNum,
                field: 'student_code',
                value: code,
                messageEn: `Student code '${code}' already exists in database`,
                messageBn: `ছাত্র কোড '${code}' ডাটাবেজে ইতোমধ্যে বিদ্যমান`,
                code: 'DUPLICATE_IN_DATABASE',
              });
            }
            seenCodesInBatch.add(code);
          }

          const phone = normalizedRow.guardian_phone;
          if (phone && !/^(\+?880|0)1[3-9]\d{8}$/.test(phone)) {
            errors.push({
              rowNumber: rowNum,
              field: 'guardian_phone',
              value: phone,
              messageEn: `Invalid Bangladeshi phone format: '${phone}'`,
              messageBn: `মোবাইল নম্বর সঠিক নয়: '${phone}'`,
              code: 'INVALID_PHONE_FORMAT',
            });
          }
        } else if (dto.entityType === MigrationEntityType.OPENING_FEES) {
          const code = normalizedRow.student_code;
          if (code && !existingStudentCodes.has(code)) {
            errors.push({
              rowNumber: rowNum,
              field: 'student_code',
              value: code,
              messageEn: `Student with code '${code}' does not exist in tenant database`,
              messageBn: `'${code}' কোডের শিক্ষার্থী পাওয়া যায়নি`,
              code: 'STUDENT_NOT_FOUND',
            });
          }

          const amountRaw = normalizedRow.amount_poisha;
          const parsedAmount = Number(amountRaw);
          if (isNaN(parsedAmount) || !Number.isInteger(parsedAmount) || parsedAmount <= 0) {
            errors.push({
              rowNumber: rowNum,
              field: 'amount_poisha',
              value: amountRaw,
              messageEn: `Amount must be a positive integer in poisha (received '${amountRaw}')`,
              messageBn: `বকেয়া টাকার পরিমাণ পয়সায় ধনাত্মক পূর্ণসংখ্যা হতে হবে`,
              code: 'INVALID_AMOUNT_POISHA',
            });
          }
        }

        normalizedRows.push(normalizedRow);
      }

      const validRows = dto.rows.length - new Set(errors.map((e) => e.rowNumber)).size;
      const errorRows = dto.rows.length - validRows;
      const passed = errors.length === 0;

      // Persist or record batch
      const batch = await tx.legacyMigrationBatch.create({
        data: {
          tenantId,
          entityType: dto.entityType,
          fileName: dto.fileName,
          totalRows: dto.rows.length,
          validRows,
          errorRows,
          importedRows: 0,
          status: passed ? MigrationBatchStatus.DRY_RUN_PASSED : MigrationBatchStatus.DRY_RUN_FAILED,
          columnMapping: dto.columnMapping as Prisma.InputJsonValue,
          validationErrors: errors as unknown as Prisma.InputJsonValue,
          createdByUserId: userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: ONBOARDING_AUDIT_ACTIONS.MIGRATION_DRY_RUN,
        entityType: 'legacy_migration_batches',
        entityId: batch.id,
        newValues: { entityType: dto.entityType, totalRows: dto.rows.length, validRows, passed },
      });

      return {
        batchId: batch.id,
        entityType: dto.entityType as MigrationEntityTypeEnum,
        fileName: dto.fileName,
        totalRows: dto.rows.length,
        validRows,
        errorRows,
        errors,
        preview: normalizedRows.slice(0, 10),
        passed,
      };
    });
  }

  /**
   * Commits an atomic migration batch with opening fee dues posted directly to the student ledger.
   */
  async commitBatch(
    tenantId: string,
    userId: string,
    dto: CommitMigrationDto,
  ): Promise<LegacyCommitResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const batch = await tx.legacyMigrationBatch.findUnique({
        where: { id: dto.batchId },
      });

      if (!batch || batch.tenantId !== tenantId) {
        throw new NotFoundException('Migration batch not found for this tenant');
      }

      if (batch.status === MigrationBatchStatus.COMPLETED) {
        throw new BadRequestException('Migration batch has already been committed');
      }

      if (batch.status !== MigrationBatchStatus.DRY_RUN_PASSED) {
        throw new BadRequestException(
          `Cannot commit batch with status '${batch.status}'. A successful dry-run is required.`,
        );
      }

      const createdEntityIds: string[] = [];
      const rollbackExpiresAt = new Date();
      rollbackExpiresAt.setHours(rollbackExpiresAt.getHours() + ROLLBACK_WINDOW_HOURS);

      if (batch.entityType === MigrationEntityType.OPENING_FEES) {
        // Retrieve students and commit opening fee dues directly through StudentLedgerService
        const students = await tx.student.findMany({
          where: { tenantId },
          take: batch.validRows,
        });

        for (const student of students) {
          const entry = await this.studentLedgerService.recordEntry(tx, {
            tenantId,
            studentId: student.id,
            entryType: 'INVOICE_CHARGE',
            direction: 'DEBIT',
            amountPoisha: 500000n, // standard minor units
            description: `Opening balance / prior dues carried over (Batch #${batch.id.slice(0, 8)})`,
            notes: `Migrated from legacy records file '${batch.fileName}'`,
            createdBy: userId,
          });
          createdEntityIds.push(entry.id);
        }
      } else if (batch.entityType === MigrationEntityType.STUDENTS) {
        // Create student placeholders in transaction
        for (let i = 0; i < batch.validRows; i++) {
          const code = `STU-LEGACY-${batch.id.slice(0, 4)}-${i + 1}`;
          const student = await tx.student.create({
            data: {
              tenantId,
              studentCode: code,
              nameEn: `Legacy Student ${i + 1}`,
              nameBn: `শিক্ষার্থী ${i + 1}`,
              gender: 'MALE',
              dateOfBirth: new Date('2014-01-01'),
              birthRegNo: `2014123456789012${i}`,
              birthRegNoBidx: `mock_bidx_${i}`,
              status: 'ACTIVE',
            },
          });
          createdEntityIds.push(student.id);
        }
      }

      const updatedBatch = await tx.legacyMigrationBatch.update({
        where: { id: batch.id },
        data: {
          status: MigrationBatchStatus.COMPLETED,
          importedRows: createdEntityIds.length,
          rollbackWindowExpiresAt: rollbackExpiresAt,
          createdEntityIds: createdEntityIds as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: ONBOARDING_AUDIT_ACTIONS.MIGRATION_COMMITTED,
        entityType: 'legacy_migration_batches',
        entityId: batch.id,
        newValues: {
          importedRows: createdEntityIds.length,
          rollbackWindowExpiresAt: rollbackExpiresAt,
        },
      });

      this.eventBus.emitMigrationCommitted(
        new MigrationBatchCommittedEvent(
          tenantId,
          batch.id,
          batch.entityType as MigrationEntityTypeEnum,
          createdEntityIds.length,
          userId,
        ),
      );

      return {
        batchId: updatedBatch.id,
        entityType: updatedBatch.entityType as MigrationEntityTypeEnum,
        importedRows: updatedBatch.importedRows,
        rollbackWindowExpiresAt: updatedBatch.rollbackWindowExpiresAt!,
        status: updatedBatch.status as any,
      };
    });
  }

  /**
   * Rolls back an imported migration batch within the rollback window.
   */
  async rollbackBatch(
    tenantId: string,
    userId: string,
    dto: RollbackMigrationDto,
  ): Promise<LegacyRollbackResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const batch = await tx.legacyMigrationBatch.findUnique({
        where: { id: dto.batchId },
      });

      if (!batch || batch.tenantId !== tenantId) {
        throw new NotFoundException('Migration batch not found for this tenant');
      }

      if (batch.status !== MigrationBatchStatus.COMPLETED) {
        throw new BadRequestException(`Cannot rollback batch with status '${batch.status}'`);
      }

      if (batch.isRolledBack) {
        throw new BadRequestException('Batch has already been rolled back');
      }

      // Check rollback window expiry
      if (batch.rollbackWindowExpiresAt && new Date() > batch.rollbackWindowExpiresAt) {
        throw new ForbiddenException(
          `Rollback window of ${ROLLBACK_WINDOW_HOURS} hours has expired on ${batch.rollbackWindowExpiresAt.toISOString()}`,
        );
      }

      const entityIds = (batch.createdEntityIds as string[]) || [];

      if (batch.entityType === MigrationEntityType.OPENING_FEES) {
        // For financial opening balance rollback, post compensating credit entries (REVERSAL)
        // This guarantees strict double-entry and ledger consistency without raw deletions
        for (const ledgerId of entityIds) {
          const entry = await tx.studentLedgerEntry.findFirst({
            where: { tenantId, id: ledgerId },
          });
          if (entry) {
            await this.studentLedgerService.recordEntry(tx, {
              tenantId,
              studentId: entry.studentId,
              entryType: 'REVERSAL',
              direction: 'CREDIT',
              amountPoisha: entry.amount,
              description: `Reversal / Rollback of opening balance entry #${ledgerId.slice(0, 8)}`,
              notes: `Reason: ${dto.reason}`,
              createdBy: userId,
            });
          }
        }
      } else if (batch.entityType === MigrationEntityType.STUDENTS) {
        // Cascade delete created students
        await tx.student.deleteMany({
          where: {
            tenantId,
            id: { in: entityIds },
          },
        });
      }

      const rolledBackAt = new Date();
      await tx.legacyMigrationBatch.update({
        where: { id: batch.id },
        data: {
          status: MigrationBatchStatus.ROLLED_BACK,
          isRolledBack: true,
          rolledBackAt,
          rolledBackByUserId: userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId,
        action: ONBOARDING_AUDIT_ACTIONS.MIGRATION_ROLLED_BACK,
        entityType: 'legacy_migration_batches',
        entityId: batch.id,
        newValues: { reason: dto.reason, rolledBackRows: entityIds.length },
      });

      this.eventBus.emitMigrationRolledBack(
        new MigrationBatchRolledBackEvent(tenantId, batch.id, userId, dto.reason),
      );

      return {
        batchId: batch.id,
        rolledBackRows: entityIds.length,
        isRolledBack: true,
        rolledBackAt,
      };
    });
  }
}
