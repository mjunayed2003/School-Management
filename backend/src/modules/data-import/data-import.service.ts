import crypto from 'node:crypto';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../core/audit/audit.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { CreateGuardianDto } from '../guardians/dto/guardian.dto.js';
import { GuardiansService } from '../guardians/guardians.service.js';
import type { CreateStudentDto } from '../students/dto/student.dto.js';
import { StudentsService } from '../students/students.service.js';
import type { CreateTeacherDto } from '../teachers/dto/teacher.dto.js';
import { TeachersService } from '../teachers/teachers.service.js';
import type {
  CommitResult,
  DryRunReport,
  ImportBatchSummary,
  ImportEntityType,
  ImportFileType,
  RollbackResult,
  RowValidationError,
  RowWarning,
} from './data-import.types.js';
import type { ImportBatchQueryDto, UploadImportDto } from './dto/import.dto.js';
import { parseCsv } from './parsers/csv.parser.js';
import { parseXlsx } from './parsers/xlsx.parser.js';
import { generateTemplate } from './templates/import-templates.js';
import { validateGuardianImportRow } from './validators/guardian-import.validator.js';
import { validateStudentImportRow } from './validators/student-import.validator.js';
import { validateTeacherImportRow } from './validators/teacher-import.validator.js';

@Injectable()
export class DataImportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(StudentsService)
    private readonly studentsService: StudentsService,
    @Inject(TeachersService)
    private readonly teachersService: TeachersService,
    @Inject(GuardiansService)
    private readonly guardiansService: GuardiansService,
  ) {}

  /**
   * Generates a downloadable bilingual import template (CSV with UTF-8 BOM or OpenXML .xlsx).
   */
  getTemplate(
    entityType: ImportEntityType,
    format: ImportFileType = 'CSV',
  ): { buffer: Buffer; fileName: string; contentType: string } {
    return generateTemplate(entityType, format);
  }

  /**
   * Uploads, parses, and validates bulk import data in Dry-Run mode.
   * Creates an audited ImportBatch record with status VALIDATED.
   * Does NOT commit entities to production tables.
   */
  async uploadAndDryRun(
    tenantId: string,
    dto: UploadImportDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DryRunReport> {
    const fileBuffer = Buffer.from(dto.contentBase64, 'base64');
    const fileName = dto.fileName.trim();
    const lowerName = fileName.toLowerCase();

    // 1. Detect file type and enforce format restrictions
    // Explicit rejection of macro-enabled spreadsheets
    if (
      lowerName.endsWith('.xlsm') ||
      lowerName.endsWith('.xlsb') ||
      lowerName.endsWith('.xltm') ||
      lowerName.endsWith('.xlam') ||
      lowerName.endsWith('.xls')
    ) {
      throw new BadRequestException(
        'Excel files with macros (.xlsm, .xlsb, .xls) are strictly forbidden for security reasons.',
      );
    }

    let fileType: ImportFileType;
    if (dto.fileType) {
      fileType = dto.fileType;
    } else if (lowerName.endsWith('.csv')) {
      fileType = 'CSV';
    } else if (lowerName.endsWith('.xlsx')) {
      fileType = 'XLSX';
    } else {
      throw new BadRequestException(
        'Unsupported file format. Only standard .csv and .xlsx files are permitted.',
      );
    }

    // 2. Parse file into structured rows using hardened parsers
    let _headers: string[] = [];
    let rawRows: Record<string, string>[] = [];

    if (fileType === 'CSV') {
      const parsed = parseCsv(fileBuffer);
      _headers = parsed.headers;
      rawRows = parsed.rows;
    } else {
      const parsed = parseXlsx(fileBuffer);
      _headers = parsed.headers;
      rawRows = parsed.rows;
    }

    if (rawRows.length === 0) {
      throw new BadRequestException('Import file contains no data rows.');
    }

    // 3. Validate every row against API schema rules
    const allErrors: RowValidationError[] = [];
    const allWarnings: RowWarning[] = [];
    const validCandidateRows: unknown[] = [];

    for (let i = 0; i < rawRows.length; i++) {
      const rowNumber = i + 2; // Row 1 is header
      const rawRow = rawRows[i]!;

      if (dto.entityType === 'STUDENT') {
        const result = validateStudentImportRow(rawRow, rowNumber);
        if (!result.isValid) {
          allErrors.push(...result.errors);
        } else if (result.data) {
          validCandidateRows.push(result.data);
        }
        allWarnings.push(...result.warnings);
      } else if (dto.entityType === 'TEACHER') {
        const result = validateTeacherImportRow(rawRow, rowNumber);
        if (!result.isValid) {
          allErrors.push(...result.errors);
        } else if (result.data) {
          validCandidateRows.push(result.data);
        }
        allWarnings.push(...result.warnings);
      } else if (dto.entityType === 'GUARDIAN') {
        const result = validateGuardianImportRow(rawRow, rowNumber);
        if (!result.isValid) {
          allErrors.push(...result.errors);
        } else if (result.data) {
          validCandidateRows.push(result.data);
        }
        allWarnings.push(...result.warnings);
      }
    }

    // 4. Generate unique batch tracking number
    const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const batchNumber = `IMP-${todayStr}-${randomSuffix}`;

    const totalRows = rawRows.length;
    const invalidRowsCount = new Set(allErrors.map((e) => e.rowNumber)).size;
    const validRowsCount = totalRows - invalidRowsCount;
    const canCommit = invalidRowsCount === 0;

    // 5. Store batch record in database
    return this.tenantDb.run(tenantId, async (tx) => {
      const batch = await tx.importBatch.create({
        data: {
          tenantId,
          batchNumber,
          entityType: dto.entityType,
          fileType,
          fileName,
          status: 'VALIDATED',
          totalRows,
          validRows: validRowsCount,
          invalidRows: invalidRowsCount,
          validationErrors: {
            errors: allErrors,
            warnings: allWarnings,
            validCandidateRows,
          } as unknown as Prisma.InputJsonValue,
          rollbackWindowHours: 24,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'IMPORT_BATCH_VALIDATED',
        entityType: 'ImportBatch',
        entityId: batch.id,
        oldValues: null,
        newValues: {
          batchNumber,
          entityType: dto.entityType,
          fileType,
          totalRows,
          validRows: validRowsCount,
          invalidRows: invalidRowsCount,
        },
      });

      // Preview top 5 rows
      const preview = rawRows.slice(0, 5) as unknown as Record<string, unknown>[];

      return {
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        entityType: batch.entityType,
        fileType: batch.fileType,
        fileName: batch.fileName,
        totalRows,
        validRows: validRowsCount,
        invalidRows: invalidRowsCount,
        errors: allErrors,
        warnings: allWarnings,
        preview,
        canCommit,
      };
    });
  }

  /**
   * Commits a validated import batch to production tables via domain services.
   * Ensures application-level encryption, blind indexing, duplicate checks, and auditing.
   */
  async commitBatch(
    tenantId: string,
    batchId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<CommitResult> {
    // 1. Load batch and verify eligibility
    const batch = await this.tenantDb.run(tenantId, async (tx) => {
      return tx.importBatch.findFirst({
        where: { tenantId, id: batchId, deletedAt: null },
      });
    });

    if (!batch) {
      throw new NotFoundException('Import batch not found');
    }

    if (batch.status === 'COMMITTED') {
      throw new BadRequestException('This import batch has already been committed');
    }

    if (batch.status === 'ROLLED_BACK') {
      throw new BadRequestException('This import batch was rolled back and cannot be committed');
    }

    if (batch.status !== 'VALIDATED') {
      throw new BadRequestException(`Cannot commit import batch in '${batch.status}' status`);
    }

    if (batch.invalidRows > 0) {
      throw new BadRequestException(
        `Cannot commit batch: contains ${batch.invalidRows} invalid rows. Please resolve validation errors and re-upload.`,
      );
    }

    const payload = batch.validationErrors as {
      validCandidateRows?: unknown[];
    } | null;

    const rowsToCommit = payload?.validCandidateRows ?? [];
    if (rowsToCommit.length === 0) {
      throw new BadRequestException('No validated rows available to commit for this batch');
    }

    const createdEntityIds: string[] = [];

    // 2. Commit each entity via domain service
    for (const candidate of rowsToCommit) {
      if (batch.entityType === 'STUDENT') {
        const student = await this.studentsService.createStudent(
          tenantId,
          candidate as unknown as CreateStudentDto,
          principal,
        );
        createdEntityIds.push(student.id);
      } else if (batch.entityType === 'TEACHER') {
        const teacher = await this.teachersService.createTeacher(
          tenantId,
          candidate as unknown as CreateTeacherDto,
          principal,
        );
        createdEntityIds.push(teacher.id);
      } else if (batch.entityType === 'GUARDIAN') {
        const guardian = await this.guardiansService.createGuardian(
          tenantId,
          candidate as unknown as CreateGuardianDto,
          principal,
        );
        createdEntityIds.push(guardian.id);
      }
    }

    // 3. Mark batch as COMMITTED
    const committedAt = new Date();
    const rollbackExpiresAt = new Date(
      committedAt.getTime() + batch.rollbackWindowHours * 3600 * 1000,
    );

    return this.tenantDb.run(tenantId, async (tx) => {
      const updated = await tx.importBatch.update({
        where: { tenantId_id: { tenantId, id: batchId } },
        data: {
          status: 'COMMITTED',
          committedAt,
          committedById: principal.userId,
          createdEntityIds: createdEntityIds as unknown as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'IMPORT_BATCH_COMMITTED',
        entityType: 'ImportBatch',
        entityId: updated.id,
        oldValues: { status: 'VALIDATED' },
        newValues: {
          status: 'COMMITTED',
          committedCount: createdEntityIds.length,
          rollbackExpiresAt: rollbackExpiresAt.toISOString(),
        },
      });

      return {
        batchId: updated.id,
        batchNumber: updated.batchNumber,
        entityType: updated.entityType,
        status: updated.status,
        committedCount: createdEntityIds.length,
        entityIds: createdEntityIds,
        committedAt: committedAt.toISOString(),
        rollbackExpiresAt: rollbackExpiresAt.toISOString(),
      };
    });
  }

  /**
   * Rolls back a committed import batch within the designated rollback window (e.g. 24h).
   * Soft-deletes all entities created by this batch in an audited transaction.
   */
  async rollbackBatch(
    tenantId: string,
    batchId: string,
    reason: string,
    principal: AuthenticatedPrincipal,
  ): Promise<RollbackResult> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const batch = await tx.importBatch.findFirst({
        where: { tenantId, id: batchId, deletedAt: null },
      });

      if (!batch) {
        throw new NotFoundException('Import batch not found');
      }

      if (batch.status === 'ROLLED_BACK') {
        throw new BadRequestException('This import batch has already been rolled back');
      }

      if (batch.status !== 'COMMITTED') {
        throw new BadRequestException(
          `Only COMMITTED batches can be rolled back (current status: ${batch.status})`,
        );
      }

      // Check rollback window
      if (!batch.committedAt) {
        throw new BadRequestException('Batch commit timestamp is missing');
      }

      const expiresAt = new Date(
        batch.committedAt.getTime() + batch.rollbackWindowHours * 3600 * 1000,
      );

      if (Date.now() > expiresAt.getTime()) {
        throw new BadRequestException(
          `The rollback window of ${batch.rollbackWindowHours} hours for this batch expired on ${expiresAt.toISOString()}`,
        );
      }

      const entityIds = (batch.createdEntityIds as string[] | null) ?? [];
      let rolledBackCount = 0;

      if (entityIds.length > 0) {
        const now = new Date();

        if (batch.entityType === 'STUDENT') {
          // Soft-delete students
          const res = await tx.student.updateMany({
            where: { tenantId, id: { in: entityIds }, deletedAt: null },
            data: { deletedAt: now },
          });
          rolledBackCount = res.count;

          // Soft-delete corresponding enrollments
          await tx.studentEnrollment.updateMany({
            where: { tenantId, studentId: { in: entityIds }, deletedAt: null },
            data: { deletedAt: now },
          });

          // Soft-delete guardian relations
          await tx.studentGuardian.updateMany({
            where: { tenantId, studentId: { in: entityIds }, deletedAt: null },
            data: { deletedAt: now },
          });
        } else if (batch.entityType === 'TEACHER') {
          const res = await tx.teacher.updateMany({
            where: { tenantId, id: { in: entityIds }, deletedAt: null },
            data: { deletedAt: now },
          });
          rolledBackCount = res.count;
        } else if (batch.entityType === 'GUARDIAN') {
          const res = await tx.guardian.updateMany({
            where: { tenantId, id: { in: entityIds }, deletedAt: null },
            data: { deletedAt: now },
          });
          rolledBackCount = res.count;
        }
      }

      const rolledBackAt = new Date();

      await tx.importBatch.update({
        where: { tenantId_id: { tenantId, id: batchId } },
        data: {
          status: 'ROLLED_BACK',
          rolledBackAt,
          rolledBackById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'IMPORT_BATCH_ROLLED_BACK',
        entityType: 'ImportBatch',
        entityId: batch.id,
        oldValues: { status: 'COMMITTED' },
        newValues: {
          status: 'ROLLED_BACK',
          rolledBackCount,
          reason,
        },
      });

      return {
        batchId: batch.id,
        batchNumber: batch.batchNumber,
        status: 'ROLLED_BACK',
        rolledBackCount,
        rolledBackAt: rolledBackAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves paginated import batches for the tenant.
   */
  async listBatches(
    tenantId: string,
    query: ImportBatchQueryDto,
  ): Promise<{
    data: ImportBatchSummary[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const where: Prisma.ImportBatchWhereInput = {
      tenantId,
      deletedAt: null,
    };

    if (query.entityType) {
      where.entityType = query.entityType;
    }
    if (query.status) {
      where.status = query.status;
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const [records, total] = await Promise.all([
        tx.importBatch.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        tx.importBatch.count({ where }),
      ]);

      const now = Date.now();

      const data = records.map((b) => {
        let canRollback = false;
        if (b.status === 'COMMITTED' && b.committedAt) {
          const expiresAt = b.committedAt.getTime() + b.rollbackWindowHours * 3600 * 1000;
          canRollback = now <= expiresAt;
        }

        return {
          id: b.id,
          tenantId: b.tenantId,
          batchNumber: b.batchNumber,
          entityType: b.entityType,
          fileType: b.fileType,
          fileName: b.fileName,
          status: b.status,
          totalRows: b.totalRows,
          validRows: b.validRows,
          invalidRows: b.invalidRows,
          committedAt: b.committedAt ? b.committedAt.toISOString() : null,
          rolledBackAt: b.rolledBackAt ? b.rolledBackAt.toISOString() : null,
          rollbackWindowHours: b.rollbackWindowHours,
          canRollback,
          createdAt: b.createdAt.toISOString(),
          updatedAt: b.updatedAt.toISOString(),
        };
      });

      return {
        data,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    });
  }

  /**
   * Retrieves single batch details including errors and warnings.
   */
  async getBatchById(
    tenantId: string,
    batchId: string,
  ): Promise<ImportBatchSummary & { errors: RowValidationError[]; warnings: RowWarning[] }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const b = await tx.importBatch.findFirst({
        where: { tenantId, id: batchId, deletedAt: null },
      });

      if (!b) {
        throw new NotFoundException('Import batch not found');
      }

      const payload = b.validationErrors as {
        errors?: RowValidationError[];
        warnings?: RowWarning[];
      } | null;

      const now = Date.now();
      let canRollback = false;
      if (b.status === 'COMMITTED' && b.committedAt) {
        const expiresAt = b.committedAt.getTime() + b.rollbackWindowHours * 3600 * 1000;
        canRollback = now <= expiresAt;
      }

      return {
        id: b.id,
        tenantId: b.tenantId,
        batchNumber: b.batchNumber,
        entityType: b.entityType,
        fileType: b.fileType,
        fileName: b.fileName,
        status: b.status,
        totalRows: b.totalRows,
        validRows: b.validRows,
        invalidRows: b.invalidRows,
        committedAt: b.committedAt ? b.committedAt.toISOString() : null,
        rolledBackAt: b.rolledBackAt ? b.rolledBackAt.toISOString() : null,
        rollbackWindowHours: b.rollbackWindowHours,
        canRollback,
        createdAt: b.createdAt.toISOString(),
        updatedAt: b.updatedAt.toISOString(),
        errors: payload?.errors ?? [],
        warnings: payload?.warnings ?? [],
      };
    });
  }
}
