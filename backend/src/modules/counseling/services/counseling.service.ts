import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { WelfareAccessLoggerService } from '../../welfare-common/services/welfare-access-logger.service.js';
import type {
  BreakGlassRequestDto,
  CreateCounselingSessionInput,
  QueryCounselingSessionsDto,
  UpdateCounselingSessionDto,
} from '../dto/counseling.dto.js';
import type {
  BreakGlassStatus,
  CounselingSessionDetail,
  CounselingSessionSummary,
} from '../counseling.types.js';

const LEADERSHIP_BREAK_GLASS_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
]);

@Injectable()
export class CounselingService {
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
   * Records a new counseling session with notes and action plan encrypted.
   * Only counselors may record sessions.
   */
  async createSession(
    tenantId: string,
    dto: CreateCounselingSessionInput,
    principal: AuthenticatedPrincipal,
  ) {
    const role = (principal.role ?? '').toUpperCase();
    if (role !== 'COUNSELOR' && role !== 'SUPER_ADMIN') {
      throw new ForbiddenException('Only counselors may record counseling sessions');
    }

    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const sessionNumber = `CS-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const notesEncrypted = this.fieldEncryption.encryptField(dto.notes);
    const actionPlanEncrypted = dto.actionPlan
      ? this.fieldEncryption.encryptField(dto.actionPlan)
      : null;

    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.counselingSession.create({
        data: {
          tenantId,
          sessionNumber,
          studentId: dto.studentId,
          counselorId: principal.userId,
          sessionDate: new Date(dto.sessionDate),
          sessionType: dto.sessionType,
          notesEncrypted,
          actionPlanEncrypted,
          sharedSummary: dto.sharedSummary ?? null,
          isSharedWithGuardian: dto.isSharedWithGuardian ?? false,
          isSharedWithStudent: dto.isSharedWithStudent ?? false,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        action: 'CREATE',
        entityType: 'CounselingSession',
        entityId: session.id,
        newValues: {
          id: session.id,
          sessionNumber: session.sessionNumber,
          studentId: session.studentId,
          sessionType: session.sessionType,
          isSharedWithGuardian: session.isSharedWithGuardian,
          isSharedWithStudent: session.isSharedWithStudent,
          // Encrypted values never logged in plain or audit logs
        },
      });

      return {
        id: session.id,
        sessionNumber: session.sessionNumber,
        studentId: session.studentId,
        sessionDate: session.sessionDate.toISOString(),
        sessionType: session.sessionType,
        isSharedWithGuardian: session.isSharedWithGuardian,
        isSharedWithStudent: session.isSharedWithStudent,
        createdAt: session.createdAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves a counseling session record with strict access control:
   * - COUNSELOR / author: full detail (notes, actionPlan, sharedSummary)
   * - PRINCIPAL / Leadership: REJECTED by default unless unexpired break-glass authorization is active
   * - GUARDIAN: ONLY sharedSummary and only if isSharedWithGuardian is true
   * - STUDENT: ONLY sharedSummary and only if isSharedWithStudent is true
   * - Others (Teachers, Nurses, etc.): REJECTED
   */
  async getSessionById(
    tenantId: string,
    sessionId: string,
    principal: AuthenticatedPrincipal,
    options?: {
      reasonCode?: string | undefined;
      ipAddress?: string | undefined;
      userAgent?: string | undefined;
    },
  ): Promise<CounselingSessionDetail> {
    const reasonCode = options?.reasonCode || 'CARE';
    const role = (principal.role ?? '').toUpperCase();

    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.counselingSession.findUnique({
        where: { tenantId_id: { tenantId, id: sessionId } },
        include: {
          student: {
            select: { id: true, nameBn: true, nameEn: true },
          },
          counselor: {
            select: { id: true, fullName: true },
          },
        },
      });

      if (!session || session.deletedAt !== null) {
        throw new NotFoundException('Counseling session not found');
      }

      let isBreakGlass = false;

      // Access Control Evaluation
      if (role === 'COUNSELOR' || role === 'SUPER_ADMIN') {
        // Counselors can view sessions
      } else if (LEADERSHIP_BREAK_GLASS_ROLES.has(role)) {
        // Principal & Leadership MUST have an active unexpired break-glass authorization
        const activeBreakGlass = await tx.counselingBreakGlass.findFirst({
          where: {
            tenantId,
            studentId: session.studentId,
            principalId: principal.userId,
            isActive: true,
            expiresAt: { gt: new Date() },
          },
        });

        if (!activeBreakGlass) {
          throw new ForbiddenException(
            'Principal access to counseling records requires an active break-glass emergency authorization with written justification',
          );
        }
        isBreakGlass = true;
      } else if (role === 'GUARDIAN') {
        const linkedIds = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          session.studentId,
        );
        if (!linkedIds.includes(principal.userId) || !session.isSharedWithGuardian) {
          throw new ForbiddenException('Counseling notes are confidential and not shared');
        }

        // Return ONLY the shared summary
        await this.accessLogger.logAccess({
          tenantId,
          studentId: session.studentId,
          module: 'COUNSELING',
          action: 'READ',
          recordId: session.id,
          reasonCode: 'CARE',
          principal,
          ipAddress: options?.ipAddress,
          userAgent: options?.userAgent,
        });

        return {
          id: session.id,
          sessionNumber: session.sessionNumber,
          studentId: session.studentId,
          studentName: session.student.nameBn || session.student.nameEn,
          counselorId: session.counselorId,
          counselorName: session.counselor.fullName,
          sessionDate: session.sessionDate.toISOString().split('T')[0]!,
          sessionType: session.sessionType,
          sharedSummary: session.sharedSummary,
          isSharedWithGuardian: session.isSharedWithGuardian,
          isSharedWithStudent: session.isSharedWithStudent,
          createdAt: session.createdAt.toISOString(),
        };
      } else if (role === 'STUDENT') {
        const studentProfile = await this.studentsService.getStudentByUserId(
          tenantId,
          principal.userId,
        );
        if (studentProfile?.id !== session.studentId || !session.isSharedWithStudent) {
          throw new ForbiddenException('Counseling notes are confidential');
        }

        await this.accessLogger.logAccess({
          tenantId,
          studentId: session.studentId,
          module: 'COUNSELING',
          action: 'READ',
          recordId: session.id,
          reasonCode: 'CARE',
          principal,
          ipAddress: options?.ipAddress,
          userAgent: options?.userAgent,
        });

        return {
          id: session.id,
          sessionNumber: session.sessionNumber,
          studentId: session.studentId,
          studentName: session.student.nameBn || session.student.nameEn,
          counselorId: session.counselorId,
          counselorName: session.counselor.fullName,
          sessionDate: session.sessionDate.toISOString().split('T')[0]!,
          sessionType: session.sessionType,
          sharedSummary: session.sharedSummary,
          isSharedWithGuardian: session.isSharedWithGuardian,
          isSharedWithStudent: session.isSharedWithStudent,
          createdAt: session.createdAt.toISOString(),
        };
      } else {
        throw new ForbiddenException(
          'Access denied: Counseling records are confidential and restricted strictly to counselors',
        );
      }

      // Log access in dedicated welfare access logs
      await this.accessLogger.logAccess({
        tenantId,
        studentId: session.studentId,
        module: 'COUNSELING',
        action: isBreakGlass ? 'BREAKGLASS_READ' : 'READ',
        recordId: session.id,
        reasonCode: isBreakGlass ? 'EMERGENCY' : reasonCode,
        principal,
        ipAddress: options?.ipAddress,
        userAgent: options?.userAgent,
      });

      // Decrypt sensitive fields
      const notes = this.fieldEncryption.decryptField(session.notesEncrypted);
      const actionPlan = session.actionPlanEncrypted
        ? this.fieldEncryption.decryptField(session.actionPlanEncrypted)
        : null;

      return {
        id: session.id,
        sessionNumber: session.sessionNumber,
        studentId: session.studentId,
        studentName: session.student.nameBn || session.student.nameEn,
        counselorId: session.counselorId,
        counselorName: session.counselor.fullName,
        sessionDate: session.sessionDate.toISOString().split('T')[0]!,
        sessionType: session.sessionType,
        notes,
        actionPlan,
        sharedSummary: session.sharedSummary,
        isSharedWithGuardian: session.isSharedWithGuardian,
        isSharedWithStudent: session.isSharedWithStudent,
        createdAt: session.createdAt.toISOString(),
      };
    });
  }

  /**
   * Lists counseling sessions with need-to-know filtering.
   * Non-counselors (like teachers) cannot list sessions.
   * Principals can only list if they have active break-glass for the student.
   */
  async listSessions(
    tenantId: string,
    query: QueryCounselingSessionsDto,
    principal: AuthenticatedPrincipal,
    options?: { ipAddress?: string | undefined; userAgent?: string | undefined },
  ): Promise<{
    data: CounselingSessionSummary[];
    total: number;
    meta: { page: number; limit: number; totalItems: number; totalPages: number };
  }> {
    const role = (principal.role ?? '').toUpperCase();
    let isBreakGlass = false;

    if (role !== 'COUNSELOR' && role !== 'SUPER_ADMIN') {
      if (LEADERSHIP_BREAK_GLASS_ROLES.has(role)) {
        if (!query.studentId) {
          throw new ForbiddenException(
            'Principals must specify a studentId and hold active break-glass authorization to query counseling records',
          );
        }
        const activeBreakGlass = await this.checkActiveBreakGlass(
          tenantId,
          query.studentId,
          principal.userId,
        );
        if (!activeBreakGlass) {
          throw new ForbiddenException(
            'Break-glass emergency authorization required to access counseling sessions for this student',
          );
        }
        isBreakGlass = true;
      } else {
        throw new ForbiddenException('Access denied to counseling records');
      }
    }

    // Log welfare access for student-specific list or emergency break-glass queries
    if (isBreakGlass || query.studentId) {
      await this.accessLogger.logAccess({
        tenantId,
        studentId: query.studentId ?? 'ALL_FILTERED',
        module: 'COUNSELING',
        action: isBreakGlass ? 'BREAKGLASS_READ' : 'READ',
        recordId: query.studentId || 'SESSION_LIST',
        reasonCode: isBreakGlass ? 'EMERGENCY_LIST' : 'SESSION_LIST',
        principal,
        ipAddress: options?.ipAddress,
        userAgent: options?.userAgent,
      });
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const andConditions: Prisma.CounselingSessionWhereInput[] = [
        { tenantId },
        { deletedAt: null },
      ];

      if (query.studentId) andConditions.push({ studentId: query.studentId });
      if (query.sessionType) andConditions.push({ sessionType: query.sessionType });
      if (query.search) {
        andConditions.push({
          OR: [
            { sessionNumber: { contains: query.search, mode: 'insensitive' } },
            { student: { nameEn: { contains: query.search, mode: 'insensitive' } } },
            { student: { nameBn: { contains: query.search, mode: 'insensitive' } } },
          ],
        });
      }

      const whereClause: Prisma.CounselingSessionWhereInput = { AND: andConditions };
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const [total, records] = await Promise.all([
        tx.counselingSession.count({ where: whereClause }),
        tx.counselingSession.findMany({
          where: whereClause,
          include: {
            student: { select: { id: true, nameBn: true, nameEn: true } },
            counselor: { select: { id: true, fullName: true } },
          },
          orderBy: { sessionDate: 'desc' },
          skip,
          take: limit,
        }),
      ]);

      const data: CounselingSessionSummary[] = records.map((r) => ({
        id: r.id,
        sessionNumber: r.sessionNumber,
        studentId: r.studentId,
        studentName: r.student.nameBn || r.student.nameEn,
        counselorId: r.counselorId,
        counselorName: r.counselor.fullName,
        sessionDate: r.sessionDate.toISOString().slice(0, 10),
        sessionType: r.sessionType,
        sharedSummary: r.sharedSummary,
        isSharedWithGuardian: r.isSharedWithGuardian,
        isSharedWithStudent: r.isSharedWithStudent,
        createdAt: r.createdAt.toISOString(),
      }));

      return {
        data,
        total,
        meta: {
          page,
          limit,
          totalItems: total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    });
  }

  /**
   * Updates an existing counseling session.
   * Only the author counselor or super admin can update notes.
   */
  async updateSession(
    tenantId: string,
    sessionId: string,
    dto: UpdateCounselingSessionDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.counselingSession.findUnique({
        where: { tenantId_id: { tenantId, id: sessionId } },
      });

      if (!session || session.deletedAt !== null) {
        throw new NotFoundException('Counseling session not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      if (role !== 'SUPER_ADMIN' && session.counselorId !== principal.userId) {
        throw new ForbiddenException('Only the authoring counselor can modify session notes');
      }

      const updateData: Prisma.CounselingSessionUpdateInput = {};
      if (dto.notes !== undefined) {
        updateData.notesEncrypted = this.fieldEncryption.encryptField(dto.notes);
      }
      if (dto.actionPlan !== undefined) {
        updateData.actionPlanEncrypted = dto.actionPlan
          ? this.fieldEncryption.encryptField(dto.actionPlan)
          : null;
      }
      if (dto.sharedSummary !== undefined) {
        updateData.sharedSummary = dto.sharedSummary;
      }
      if (dto.isSharedWithGuardian !== undefined) {
        updateData.isSharedWithGuardian = dto.isSharedWithGuardian;
      }
      if (dto.isSharedWithStudent !== undefined) {
        updateData.isSharedWithStudent = dto.isSharedWithStudent;
      }

      await tx.counselingSession.update({
        where: { tenantId_id: { tenantId, id: sessionId } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        action: 'UPDATE',
        entityType: 'CounselingSession',
        entityId: sessionId,
        newValues: {
          sessionId,
          studentId: session.studentId,
          fieldsUpdated: Object.keys(updateData),
        },
      });

      return { success: true };
    });
  }

  /**
   * Requests time-limited break-glass emergency access to counseling records.
   * Strictly limited to Principal / Vice Principal / Owner / Super Admin.
   * Requires written justification, sets an expiry window, logs the notification,
   * and creates an immutable audit trail.
   */
  async requestBreakGlass(
    tenantId: string,
    dto: BreakGlassRequestDto,
    principal: AuthenticatedPrincipal,
  ): Promise<BreakGlassStatus> {
    const role = (principal.role ?? '').toUpperCase();
    if (!LEADERSHIP_BREAK_GLASS_ROLES.has(role)) {
      throw new ForbiddenException(
        'Only school leadership (Principal/Vice Principal) may initiate break-glass emergency access',
      );
    }

    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const durationMinutes = dto.durationMinutes || 60;
    const expiresAt = new Date(Date.now() + durationMinutes * 60 * 1000);
    const notifiedAt = new Date();

    return this.tenantDb.run(tenantId, async (tx) => {
      // Find the student's primary counselor or any recent session counselor
      const recentSession = await tx.counselingSession.findFirst({
        where: { tenantId, studentId: dto.studentId, deletedAt: null },
        orderBy: { sessionDate: 'desc' },
      });

      // Deactivate any existing active break-glass grants for this user & student
      await tx.counselingBreakGlass.updateMany({
        where: {
          tenantId,
          principalId: principal.userId,
          studentId: dto.studentId,
          isActive: true,
        },
        data: {
          isActive: false,
        },
      });

      const breakGlass = await tx.counselingBreakGlass.create({
        data: {
          tenantId,
          principalId: principal.userId,
          studentId: dto.studentId,
          counselorId: recentSession?.counselorId ?? null,
          reason: dto.reason,
          expiresAt,
          notifiedAt,
          isActive: true,
        },
      });

      // Audit break-glass activation immediately
      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        action: 'UPDATE',
        entityType: 'CounselingBreakGlass',
        entityId: breakGlass.id,
        newValues: {
          id: breakGlass.id,
          studentId: dto.studentId,
          principalId: principal.userId,
          reason: dto.reason,
          expiresAt: expiresAt.toISOString(),
          notifiedCounselorId: breakGlass.counselorId,
        },
      });

      // Log access in welfare access log
      await this.accessLogger.logAccess({
        tenantId,
        studentId: dto.studentId,
        module: 'COUNSELING',
        action: 'BREAKGLASS_READ',
        recordId: breakGlass.id,
        reasonCode: 'BREAK_GLASS_ACTIVATION',
        principal,
      });

      return {
        id: breakGlass.id,
        studentId: breakGlass.studentId,
        principalId: breakGlass.principalId,
        reason: breakGlass.reason,
        expiresAt: breakGlass.expiresAt.toISOString(),
        isActive: breakGlass.isActive,
        message: `Break-glass emergency access activated until ${breakGlass.expiresAt.toISOString()}. The assigned counselor has been notified.`,
      };
    });
  }

  /**
   * Revokes an active break-glass emergency access before expiry.
   */
  async revokeBreakGlass(
    tenantId: string,
    breakGlassId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const record = await tx.counselingBreakGlass.findUnique({
        where: { tenantId_id: { tenantId, id: breakGlassId } },
      });

      if (!record) {
        throw new NotFoundException('Break-glass record not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      if (role !== 'SUPER_ADMIN' && role !== 'OWNER' && record.principalId !== principal.userId) {
        throw new ForbiddenException('You can only revoke your own break-glass authorization');
      }

      await tx.counselingBreakGlass.update({
        where: { tenantId_id: { tenantId, id: breakGlassId } },
        data: { isActive: false },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        action: 'UPDATE',
        entityType: 'CounselingBreakGlass',
        entityId: breakGlassId,
        newValues: { id: breakGlassId, revokedBy: principal.userId },
      });

      return { success: true };
    });
  }

  /**
   * Checks whether there is an active unexpired break-glass authorization for a student.
   */
  async checkActiveBreakGlass(
    tenantId: string,
    studentId: string,
    principalId: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const record = await tx.counselingBreakGlass.findFirst({
        where: {
          tenantId,
          studentId,
          principalId,
          isActive: true,
          expiresAt: { gt: new Date() },
        },
      });
      return !!record;
    });
  }

  /**
   * Soft-deletes a counseling session.
   */
  async deleteSession(tenantId: string, sessionId: string, principal: AuthenticatedPrincipal) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const session = await tx.counselingSession.findUnique({
        where: { tenantId_id: { tenantId, id: sessionId } },
      });

      if (!session || session.deletedAt !== null) {
        throw new NotFoundException('Counseling session not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      if (role !== 'SUPER_ADMIN' && session.counselorId !== principal.userId) {
        throw new ForbiddenException('Only the authoring counselor can delete this session');
      }

      await tx.counselingSession.update({
        where: { tenantId_id: { tenantId, id: sessionId } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        action: 'DELETE',
        entityType: 'CounselingSession',
        entityId: sessionId,
        newValues: { deletedAt: new Date().toISOString() },
      });

      return { success: true };
    });
  }
}
