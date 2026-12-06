import type { Prisma } from '@prisma/client';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type {
  CreateStaffProfileDto,
  UpdateStaffProfileDto,
  CreateServiceRecordDto,
  StaffProfileQueryDto,
} from '../dto/staff-profile.dto.js';
import type { StaffProfileSummary, ServiceRecordDetail } from '../hr.types.js';

@Injectable()
export class HrStaffService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
  ) {}

  async createStaffProfile(
    tenantId: string,
    dto: CreateStaffProfileDto,
    principal: AuthenticatedPrincipal,
  ): Promise<StaffProfileSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Check unique employeeId
      const existingEmployee = await tx.hrStaffProfile.findFirst({
        where: { tenantId, employeeId: dto.employeeId },
      });
      if (existingEmployee) {
        throw new BadRequestException(`Employee ID '${dto.employeeId}' already exists`);
      }

      // 2. If userId provided, check unique
      if (dto.userId) {
        const existingUser = await tx.hrStaffProfile.findFirst({
          where: { tenantId, userId: dto.userId },
        });
        if (existingUser) {
          throw new BadRequestException('A staff profile is already linked to this user account');
        }
      }

      const created = await tx.hrStaffProfile.create({
        data: {
          tenantId,
          userId: dto.userId ?? null,
          teacherId: dto.teacherId ?? null,
          employeeId: dto.employeeId,
          employmentType: dto.employmentType,
          department: dto.department,
          designation: dto.designation,
          joiningDate: new Date(dto.joiningDate),
          confirmationDate: dto.confirmationDate ? new Date(dto.confirmationDate) : null,
          status: dto.status,
          workEmail: dto.workEmail ?? null,
          workPhone: dto.workPhone ?? null,
          emergencyContact: dto.emergencyContact ?? null,
          metadata: (dto.metadata as unknown as Prisma.InputJsonValue) ?? undefined,
        },
      });

      // 3. Create initial JOINING service record
      await tx.hrServiceRecord.create({
        data: {
          tenantId,
          staffProfileId: created.id,
          recordType: 'JOINING',
          effectiveDate: new Date(dto.joiningDate),
          newDesignation: dto.designation,
          newDepartment: dto.department,
          reason: 'Initial appointment',
          approvedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_STAFF_PROFILE_CREATED',
        entityType: 'HrStaffProfile',
        entityId: created.id,
        newValues: {
          employeeId: created.employeeId,
          department: created.department,
          designation: created.designation,
        },
      });

      return this.mapProfile(created);
    });
  }

  async updateStaffProfile(
    tenantId: string,
    id: string,
    dto: UpdateStaffProfileDto,
    principal: AuthenticatedPrincipal,
  ): Promise<StaffProfileSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id },
      });
      if (!existing) {
        throw new NotFoundException('Staff profile not found');
      }

      const updated = await tx.hrStaffProfile.update({
        where: { tenantId_id: { tenantId, id } },
        data: {
          employmentType: dto.employmentType ?? existing.employmentType,
          department: dto.department ?? existing.department,
          designation: dto.designation ?? existing.designation,
          confirmationDate: dto.confirmationDate
            ? new Date(dto.confirmationDate)
            : existing.confirmationDate,
          status: dto.status ?? existing.status,
          workEmail: dto.workEmail !== undefined ? dto.workEmail : existing.workEmail,
          workPhone: dto.workPhone !== undefined ? dto.workPhone : existing.workPhone,
          emergencyContact:
            dto.emergencyContact !== undefined ? dto.emergencyContact : existing.emergencyContact,
          metadata:
            dto.metadata !== undefined
              ? (dto.metadata as unknown as Prisma.InputJsonValue)
              : (existing.metadata as Prisma.InputJsonValue | undefined),
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_STAFF_PROFILE_UPDATED',
        entityType: 'HrStaffProfile',
        entityId: updated.id,
        oldValues: {
          department: existing.department,
          designation: existing.designation,
          status: existing.status,
        },
        newValues: {
          department: updated.department,
          designation: updated.designation,
          status: updated.status,
        },
      });

      return this.mapProfile(updated);
    });
  }

  async getStaffProfileById(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<StaffProfileSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      // IDOR check: if role is TEACHER or STAFF, must be own profile
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        if (profile.userId !== principal.userId) {
          throw new ForbiddenException('You are not authorized to view another employee profile');
        }
      }

      return this.mapProfile(profile);
    });
  }

  async getMyStaffProfile(
    tenantId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<StaffProfileSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, userId: principal.userId },
      });
      if (!profile) {
        throw new NotFoundException('No staff profile linked to your user account');
      }
      return this.mapProfile(profile);
    });
  }

  async listStaffProfiles(
    tenantId: string,
    query: StaffProfileQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{ data: StaffProfileSummary[]; total: number; page: number; limit: number }> {
    // IDOR check: teachers/staff cannot list all employees
    if (['TEACHER', 'STAFF'].includes(principal.role)) {
      throw new ForbiddenException('You do not have permission to view all staff profiles');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // Auto-sync active Teachers & Staff Users into HrStaffProfile if not yet linked
      const existingTeachers = await tx.teacher.findMany({
        where: { tenantId, deletedAt: null },
        select: {
          id: true,
          userId: true,
          nameEn: true,
          nameBn: true,
          designation: true,
          joiningDate: true,
          email: true,
        },
      });
      if (existingTeachers.length > 0) {
        const linkedByTeacher = await tx.hrStaffProfile.findMany({
          where: {
            tenantId,
            OR: [
              { teacherId: { in: existingTeachers.map((t) => t.id) } },
              {
                userId: {
                  in: existingTeachers.map((t) => t.userId).filter((u): u is string => Boolean(u)),
                },
              },
            ],
          },
          select: { teacherId: true, userId: true },
        });
        const linkedTeacherIds = new Set(linkedByTeacher.map((r) => r.teacherId).filter(Boolean));
        const linkedUserIds = new Set(linkedByTeacher.map((r) => r.userId).filter(Boolean));

        for (const t of existingTeachers) {
          if (!linkedTeacherIds.has(t.id) && (!t.userId || !linkedUserIds.has(t.userId))) {
            const empCode = `TCH-${t.id.slice(0, 8).toUpperCase()}`;
            const existsByCode = await tx.hrStaffProfile.findFirst({
              where: { tenantId, employeeId: empCode },
            });
            if (!existsByCode) {
              await tx.hrStaffProfile.create({
                data: {
                  tenantId,
                  userId: t.userId ?? null,
                  teacherId: t.id,
                  employeeId: empCode,
                  employmentType: 'PERMANENT',
                  department: 'Academic',
                  designation: t.designation || 'Assistant Teacher',
                  joiningDate: t.joiningDate ?? new Date(),
                  status: 'ACTIVE',
                  workEmail: t.email ?? null,
                  metadata: { name: t.nameEn || t.nameBn },
                },
              });
            }
          }
        }
      }

      const where: Prisma.HrStaffProfileWhereInput = { tenantId };
      if (query.department) where.department = query.department;
      if (query.designation) where.designation = query.designation;
      if (query.status) where.status = query.status;

      const skip = (query.page - 1) * query.limit;
      const [total, records] = await Promise.all([
        tx.hrStaffProfile.count({ where }),
        tx.hrStaffProfile.findMany({
          where,
          skip,
          take: query.limit,
          orderBy: { createdAt: 'desc' },
        }),
      ]);

      return {
        data: records.map((r) => this.mapProfile(r)),
        total,
        page: query.page,
        limit: query.limit,
      };
    });
  }

  async createServiceRecord(
    tenantId: string,
    staffProfileId: string,
    dto: CreateServiceRecordDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ServiceRecordDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      const record = await tx.hrServiceRecord.create({
        data: {
          tenantId,
          staffProfileId,
          recordType: dto.recordType,
          effectiveDate: new Date(dto.effectiveDate),
          previousDesignation: dto.previousDesignation ?? profile.designation,
          newDesignation: dto.newDesignation ?? null,
          previousDepartment: dto.previousDepartment ?? profile.department,
          newDepartment: dto.newDepartment ?? null,
          previousSalaryMinorUnits: dto.previousSalaryMinorUnits
            ? BigInt(dto.previousSalaryMinorUnits)
            : null,
          newSalaryMinorUnits: dto.newSalaryMinorUnits ? BigInt(dto.newSalaryMinorUnits) : null,
          reason: dto.reason ?? null,
          referenceNumber: dto.referenceNumber ?? null,
          approvedById: principal.userId,
        },
      });

      // If designation or department changed, update profile
      const updateData: Prisma.HrStaffProfileUpdateInput = {};
      if (dto.newDesignation) updateData.designation = dto.newDesignation;
      if (dto.newDepartment) updateData.department = dto.newDepartment;
      if (dto.recordType === 'CONFIRMATION')
        updateData.confirmationDate = new Date(dto.effectiveDate);
      if (dto.recordType === 'RESIGNATION') updateData.status = 'RESIGNED';
      if (dto.recordType === 'RETIREMENT') updateData.status = 'RETIRED';

      if (Object.keys(updateData).length > 0) {
        await tx.hrStaffProfile.update({
          where: { tenantId_id: { tenantId, id: staffProfileId } },
          data: updateData,
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_SERVICE_RECORD_CREATED',
        entityType: 'HrServiceRecord',
        entityId: record.id,
        newValues: { recordType: record.recordType, effectiveDate: dto.effectiveDate },
      });

      return this.mapServiceRecord(record);
    });
  }

  async listServiceRecords(
    tenantId: string,
    staffProfileId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<ServiceRecordDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      // IDOR check
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        if (profile.userId !== principal.userId) {
          throw new ForbiddenException('You are not authorized to view this service record');
        }
      }

      const records = await tx.hrServiceRecord.findMany({
        where: { tenantId, staffProfileId },
        orderBy: { effectiveDate: 'desc' },
      });

      return records.map((r) => this.mapServiceRecord(r));
    });
  }

  private mapProfile(
    profile: Prisma.HrStaffProfileGetPayload<Record<string, never>>,
  ): StaffProfileSummary {
    const meta =
      profile.metadata && typeof profile.metadata === 'object'
        ? (profile.metadata as Record<string, unknown>)
        : null;
    const nameFromMeta =
      meta && typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : null;
    return {
      id: profile.id,
      tenantId: profile.tenantId,
      userId: profile.userId,
      teacherId: profile.teacherId,
      employeeId: profile.employeeId,
      name: nameFromMeta,
      employmentType: profile.employmentType,
      department: profile.department,
      designation: profile.designation,
      joiningDate: profile.joiningDate.toISOString().split('T')[0] ?? '',
      confirmationDate: profile.confirmationDate
        ? (profile.confirmationDate.toISOString().split('T')[0] ?? null)
        : null,
      status: profile.status,
      workEmail: profile.workEmail,
      workPhone: profile.workPhone,
      metadata: meta,
      createdAt: profile.createdAt.toISOString(),
      updatedAt: profile.updatedAt.toISOString(),
    };
  }

  private mapServiceRecord(
    r: Prisma.HrServiceRecordGetPayload<Record<string, never>>,
  ): ServiceRecordDetail {
    return {
      id: r.id,
      tenantId: r.tenantId,
      staffProfileId: r.staffProfileId,
      recordType: r.recordType,
      effectiveDate: r.effectiveDate.toISOString().split('T')[0] ?? '',
      previousDesignation: r.previousDesignation,
      newDesignation: r.newDesignation,
      previousDepartment: r.previousDepartment,
      newDepartment: r.newDepartment,
      previousSalaryMinorUnits: r.previousSalaryMinorUnits
        ? r.previousSalaryMinorUnits.toString()
        : null,
      newSalaryMinorUnits: r.newSalaryMinorUnits ? r.newSalaryMinorUnits.toString() : null,
      reason: r.reason,
      referenceNumber: r.referenceNumber,
      approvedById: r.approvedById,
      createdAt: r.createdAt.toISOString(),
    };
  }
}
