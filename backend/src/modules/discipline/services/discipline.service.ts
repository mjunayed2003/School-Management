import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import { WelfareAccessLoggerService } from '../../welfare-common/services/welfare-access-logger.service.js';
import type {
  CreateDisciplineIncidentDto,
  QueryDisciplineIncidentsDto,
  UpdateDisciplineIncidentDto,
} from '../dto/discipline.dto.js';
import type { DisciplineIncidentDetail, DisciplineIncidentSummary } from '../discipline.types.js';

const ADMIN_AND_LEADERSHIP_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
]);

@Injectable()
export class DisciplineService {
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
   * Creates a new discipline incident record.
   * Descriptions and internal notes are encrypted at application level.
   */
  async createIncident(
    tenantId: string,
    dto: CreateDisciplineIncidentDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      if (dto.academicYearId) {
        const yearRecord = await tx.academicYear.findUnique({
          where: { tenantId_id: { tenantId, id: dto.academicYearId } },
          select: { id: true },
        });
        if (!yearRecord) {
          throw new NotFoundException('Academic year not found');
        }
      }

      const year = new Date().getFullYear();
      const count = await tx.disciplineIncident.count({ where: { tenantId } });
      const incidentNumber = `DISC-${year}-${String(count + 1).padStart(4, '0')}`;

      // Encrypt sensitive content before persisting
      const descriptionEncrypted = this.fieldEncryption.encryptField(dto.description);
      const internalNotesEncrypted = dto.internalNotes
        ? this.fieldEncryption.encryptField(dto.internalNotes)
        : null;

      const incident = await tx.disciplineIncident.create({
        data: {
          tenantId,
          incidentNumber,
          incidentDate: new Date(dto.incidentDate),
          incidentType: dto.incidentType,
          severity: dto.severity,
          title: dto.title,
          descriptionEncrypted,
          actionTaken: dto.actionTaken,
          followUp: dto.followUp ?? null,
          internalNotesEncrypted,
          studentId: dto.studentId,
          reportedById: principal.userId,
          academicYearId: dto.academicYearId ?? null,
          notifyGuardian: dto.notifyGuardian,
          guardianNotifiedAt: dto.notifyGuardian ? new Date() : null,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'DisciplineIncident',
        entityId: incident.id,
        action: 'CREATE',
        oldValues: null,
        newValues: {
          incidentNumber: incident.incidentNumber,
          incidentType: incident.incidentType,
          severity: incident.severity,
          studentId: incident.studentId,
          notifyGuardian: incident.notifyGuardian,
        },
      });

      return {
        id: incident.id,
        incidentNumber: incident.incidentNumber,
        incidentDate: dto.incidentDate,
        title: incident.title,
        message: 'Discipline incident recorded successfully',
      };
    });
  }

  /**
   * Retrieves a discipline incident by ID with strict need-to-know visibility.
   * Access is logged in the dedicated welfare access log.
   */
  async getIncidentById(
    tenantId: string,
    incidentId: string,
    principal: AuthenticatedPrincipal,
    reasonCode = 'CARE',
    ipAddress?: string,
    userAgent?: string,
  ): Promise<DisciplineIncidentDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const incident = await tx.disciplineIncident.findUnique({
        where: { tenantId_id: { tenantId, id: incidentId } },
        include: {
          student: { select: { id: true, nameBn: true, nameEn: true, currentSectionId: true } },
          reportedBy: { select: { fullName: true } },
        },
      });

      if (!incident || incident.deletedAt !== null) {
        throw new NotFoundException('Discipline incident not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isLeadership = ADMIN_AND_LEADERSHIP_ROLES.has(role);

      // Access control checks
      if (!isLeadership) {
        if (role === 'CLASS_TEACHER') {
          // Allowed if student is in class teacher's section or if teacher reported it
          const isReporter = incident.reportedById === principal.userId;
          let isClassTeacherForStudent = false;

          if (incident.student.currentSectionId) {
            const section = await tx.section.findUnique({
              where: { tenantId_id: { tenantId, id: incident.student.currentSectionId } },
            });
            if (section?.classTeacherId === principal.userId) {
              isClassTeacherForStudent = true;
            }
          }

          if (!isReporter && !isClassTeacherForStudent) {
            throw new ForbiddenException(
              'Access denied: You can only view incidents for your own class or reported by you',
            );
          }
        } else if (role === 'TEACHER') {
          // Regular teachers can ONLY see incidents they reported
          if (incident.reportedById !== principal.userId) {
            throw new ForbiddenException(
              'Access denied: Teachers can only view discipline incidents they reported',
            );
          }
        } else if (role === 'GUARDIAN') {
          const linkedIds = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            incident.studentId,
          );
          if (!linkedIds.includes(principal.userId) || !incident.notifyGuardian) {
            throw new ForbiddenException('Access denied: Incident is not accessible');
          }
        } else if (role === 'STUDENT') {
          const studentProfile = await this.studentsService.getStudentByUserId(
            tenantId,
            principal.userId,
          );
          if (studentProfile?.id !== incident.studentId) {
            throw new ForbiddenException('Access denied: You can only view your own records');
          }
        } else {
          throw new ForbiddenException('Access denied to discipline records');
        }
      }

      // Log access in dedicated welfare access logs
      await this.accessLogger.logAccess({
        tenantId,
        studentId: incident.studentId,
        module: 'DISCIPLINE',
        action: 'READ',
        recordId: incident.id,
        reasonCode,
        principal,
        ipAddress,
        userAgent,
      });

      // Decrypt sensitive fields
      const description = this.fieldEncryption.decryptField(incident.descriptionEncrypted);

      // Students and guardians NEVER see internal notes
      let internalNotes: string | null = null;
      const isStaffOrAdmin = role !== 'STUDENT' && role !== 'GUARDIAN';
      if (isStaffOrAdmin && incident.internalNotesEncrypted) {
        internalNotes = this.fieldEncryption.decryptField(incident.internalNotesEncrypted);
      }

      return {
        id: incident.id,
        incidentNumber: incident.incidentNumber,
        incidentDate: incident.incidentDate.toISOString().split('T')[0]!,
        incidentType: incident.incidentType,
        severity: incident.severity,
        title: incident.title,
        description,
        actionTaken: incident.actionTaken,
        followUp: incident.followUp,
        internalNotes,
        studentId: incident.studentId,
        studentName: incident.student.nameBn || incident.student.nameEn,
        reportedById: incident.reportedById,
        reportedByName: incident.reportedBy.fullName,
        notifyGuardian: incident.notifyGuardian,
        createdAt: incident.createdAt.toISOString(),
      };
    });
  }

  /**
   * Lists discipline incidents with need-to-know filtering.
   */
  async listIncidents(
    tenantId: string,
    query: QueryDisciplineIncidentsDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    data: DisciplineIncidentSummary[];
    total: number;
    meta: { page: number; limit: number; totalItems: number; totalPages: number };
  }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const role = (principal.role ?? '').toUpperCase();
      const isLeadership = ADMIN_AND_LEADERSHIP_ROLES.has(role);

      const andConditions: Prisma.DisciplineIncidentWhereInput[] = [
        { tenantId },
        { deletedAt: null },
      ];

      if (query.studentId) andConditions.push({ studentId: query.studentId });
      if (query.incidentType) andConditions.push({ incidentType: query.incidentType });
      if (query.severity) andConditions.push({ severity: query.severity });
      if (query.search) {
        andConditions.push({
          OR: [
            { incidentNumber: { contains: query.search, mode: 'insensitive' } },
            { title: { contains: query.search, mode: 'insensitive' } },
            { student: { nameEn: { contains: query.search, mode: 'insensitive' } } },
            { student: { nameBn: { contains: query.search, mode: 'insensitive' } } },
          ],
        });
      }

      // Scoping rules based on role
      if (!isLeadership) {
        if (role === 'TEACHER') {
          andConditions.push({ reportedById: principal.userId });
        } else if (role === 'CLASS_TEACHER') {
          // Class sections where user is class teacher
          const sections = await tx.section.findMany({
            where: { tenantId, classTeacherId: principal.userId },
            select: { id: true },
          });
          const sectionIds = sections.map((s) => s.id);

          andConditions.push({
            OR: [
              { reportedById: principal.userId },
              { student: { currentSectionId: { in: sectionIds } } },
            ],
          });
        } else if (role === 'GUARDIAN') {
          const links = await tx.studentGuardian.findMany({
            where: { tenantId, guardianId: principal.userId },
            select: { studentId: true },
          });
          const linkedStudentIds = links.map((l) => l.studentId);
          andConditions.push({ studentId: { in: linkedStudentIds } });
          andConditions.push({ notifyGuardian: true });
        } else if (role === 'STUDENT') {
          const stu = await tx.student.findFirst({
            where: { tenantId, userId: principal.userId },
            select: { id: true },
          });
          if (!stu) {
            return {
              data: [],
              total: 0,
              meta: { page: 1, limit: query.limit || 20, totalItems: 0, totalPages: 1 },
            };
          }
          andConditions.push({ studentId: stu.id });
        } else {
          return {
            data: [],
            total: 0,
            meta: { page: 1, limit: query.limit || 20, totalItems: 0, totalPages: 1 },
          };
        }
      }

      const whereClause: Prisma.DisciplineIncidentWhereInput = { AND: andConditions };
      const page = Math.max(1, query.page || 1);
      const limit = Math.min(100, Math.max(1, query.limit || 20));
      const skip = (page - 1) * limit;

      const [total, records] = await Promise.all([
        tx.disciplineIncident.count({ where: whereClause }),
        tx.disciplineIncident.findMany({
          where: whereClause,
          include: {
            student: { select: { nameBn: true, nameEn: true } },
            reportedBy: { select: { fullName: true } },
          },
          orderBy: { incidentDate: 'desc' },
          skip,
          take: limit,
        }),
      ]);

      const data: DisciplineIncidentSummary[] = records.map((r) => ({
        id: r.id,
        incidentNumber: r.incidentNumber,
        incidentDate: r.incidentDate.toISOString().slice(0, 10),
        incidentType: r.incidentType,
        severity: r.severity,
        title: r.title,
        actionTaken: r.actionTaken,
        followUp: r.followUp,
        studentId: r.studentId,
        studentName: r.student.nameBn || r.student.nameEn,
        reportedById: r.reportedById,
        reportedByName: r.reportedBy.fullName,
        notifyGuardian: r.notifyGuardian,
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
   * Updates an incident's action or internal notes.
   */
  async updateIncident(
    tenantId: string,
    incidentId: string,
    dto: UpdateDisciplineIncidentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const incident = await tx.disciplineIncident.findUnique({
        where: { tenantId_id: { tenantId, id: incidentId } },
      });

      if (!incident || incident.deletedAt !== null) {
        throw new NotFoundException('Discipline incident not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isLeadership = ADMIN_AND_LEADERSHIP_ROLES.has(role);
      if (!isLeadership && incident.reportedById !== principal.userId) {
        throw new ForbiddenException('Only administrators or the reporter can edit this incident');
      }

      const updateData: Prisma.DisciplineIncidentUpdateInput = {};
      if (dto.actionTaken !== undefined) updateData.actionTaken = dto.actionTaken;
      if (dto.followUp !== undefined) updateData.followUp = dto.followUp;
      if (dto.notifyGuardian !== undefined) updateData.notifyGuardian = dto.notifyGuardian;
      if (dto.internalNotes !== undefined) {
        updateData.internalNotesEncrypted = dto.internalNotes
          ? this.fieldEncryption.encryptField(dto.internalNotes)
          : null;
      }

      const updated = await tx.disciplineIncident.update({
        where: { tenantId_id: { tenantId, id: incident.id } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'DisciplineIncident',
        entityId: incident.id,
        action: 'UPDATE',
        oldValues: { actionTaken: incident.actionTaken, notifyGuardian: incident.notifyGuardian },
        newValues: { actionTaken: updated.actionTaken, notifyGuardian: updated.notifyGuardian },
      });

      return updated;
    });
  }

  /**
   * Soft deletes a discipline incident record.
   */
  async softDeleteIncident(
    tenantId: string,
    incidentId: string,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const incident = await tx.disciplineIncident.findUnique({
        where: { tenantId_id: { tenantId, id: incidentId } },
      });

      if (!incident || incident.deletedAt !== null) {
        throw new NotFoundException('Discipline incident not found');
      }

      const role = (principal.role ?? '').toUpperCase();
      const isLeadership = ADMIN_AND_LEADERSHIP_ROLES.has(role);
      if (!isLeadership && incident.reportedById !== principal.userId) {
        throw new ForbiddenException(
          'Only administrators or the reporter can delete this incident',
        );
      }

      await tx.disciplineIncident.update({
        where: { tenantId_id: { tenantId, id: incident.id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'DisciplineIncident',
        entityId: incident.id,
        action: 'DELETE',
        oldValues: { deletedAt: null },
        newValues: { deletedAt: new Date().toISOString() },
      });

      return { success: true, message: 'Discipline record deleted' };
    });
  }
}
