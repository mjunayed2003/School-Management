import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import type { Prisma, TeacherStatus } from '@prisma/client';
import { AccessService } from '../../core/access/access.service.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type { CreateTeacherDto, TeacherQueryDto, UpdateTeacherDto } from './dto/teacher.dto.js';
import { TeacherAccessPolicy } from './teacher.policy.js';
import type { TeachersPublicService, TeacherSummary } from './teachers.public-api.ts';
import type { TeacherProfile } from './teachers.types.js';

@Injectable()
export class TeachersService implements TeachersPublicService, OnModuleInit {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccessService)
    private readonly accessService: AccessService,
    @Inject(TeacherAccessPolicy)
    private readonly teacherPolicy: TeacherAccessPolicy,
  ) {}

  onModuleInit(): void {
    this.accessService.registerPolicy(this.teacherPolicy);
  }

  private isValidCiphertextBundle(value: string): boolean {
    try {
      this.fieldEncryption.parseBundle(value);
      return true;
    } catch {
      return false;
    }
  }

  private ensureEncryptedPhone(
    rawPhone: string | null | undefined,
    existingBidx?: string | null,
  ): { phone: string; phoneBidx: string } {
    const trimmed = rawPhone?.trim();
    if (!trimmed) {
      const fallback = '01700000000';
      return {
        phone: this.fieldEncryption.encryptField(fallback),
        phoneBidx: this.fieldEncryption.blindIndex(fallback, 'phone'),
      };
    }

    if (this.isValidCiphertextBundle(trimmed)) {
      const bidx =
        existingBidx?.trim() ||
        this.fieldEncryption.blindIndex(this.fieldEncryption.decryptField(trimmed), 'phone');
      return { phone: trimmed, phoneBidx: bidx };
    }

    // Encrypt plaintext phone values (e.g. from seeded/legacy User rows) before writing to Teacher
    return {
      phone: this.fieldEncryption.encryptField(trimmed),
      phoneBidx: this.fieldEncryption.blindIndex(trimmed, 'phone'),
    };
  }

  private mapToProfile(teacher: {
    id: string;
    tenantId: string;
    userId: string | null;
    nameBn: string;
    nameEn: string;
    designation: string;
    subjects: string[];
    qualification: string;
    joiningDate: Date;
    phone: string;
    phoneBidx: string;
    email: string | null;
    status: TeacherStatus;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): TeacherProfile {
    return {
      id: teacher.id,
      tenantId: teacher.tenantId,
      userId: teacher.userId,
      nameBn: teacher.nameBn,
      nameEn: teacher.nameEn,
      designation: teacher.designation,
      subjects: teacher.subjects,
      qualification: teacher.qualification,
      joiningDate: teacher.joiningDate.toISOString().split('T')[0]!,
      phone: this.fieldEncryption.maskField(
        this.fieldEncryption.decryptField(teacher.phone),
        'phone',
      ),
      email: teacher.email,
      status: teacher.status,
      createdAt: teacher.createdAt.toISOString(),
      updatedAt: teacher.updatedAt.toISOString(),
      deletedAt: teacher.deletedAt ? teacher.deletedAt.toISOString() : null,
    };
  }

  async createTeacher(
    tenantId: string,
    dto: CreateTeacherDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<TeacherProfile> {
    const encryptedPhone = this.fieldEncryption.encryptField(dto.phone);
    const phoneBidx = this.fieldEncryption.blindIndex(dto.phone, 'phone');
    const joiningDate = new Date(dto.joiningDate);

    return this.tenantDb.run(tenantId, async (tx) => {
      // Validate unique user link if provided
      if (dto.userId) {
        const existing = await tx.teacher.findFirst({
          where: { tenantId, userId: dto.userId, deletedAt: null },
        });
        if (existing) {
          throw new BadRequestException('A teacher profile is already linked to this user account');
        }
      }

      const teacher = await tx.teacher.create({
        data: {
          tenantId,
          userId: dto.userId ?? null,
          nameBn: dto.nameBn,
          nameEn: dto.nameEn,
          designation: dto.designation,
          subjects: dto.subjects,
          qualification: dto.qualification,
          joiningDate,
          phone: encryptedPhone,
          phoneBidx,
          email: dto.email ?? null,
          status: 'ACTIVE',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal?.userId ?? null,
        actorRole: principal?.role ?? null,
        action: 'TEACHER_CREATED',
        entityType: 'Teacher',
        entityId: teacher.id,
        oldValues: null,
        newValues: {
          nameEn: teacher.nameEn,
          designation: teacher.designation,
          joiningDate: dto.joiningDate,
        },
      });

      return this.mapToProfile(teacher);
    });
  }

  async getTeacher(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<TeacherProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!teacher) {
        throw new NotFoundException('Teacher not found');
      }

      const profile = this.mapToProfile(teacher);
      return this.accessService.enforce(principal, 'READ', 'Teacher', profile);
    });
  }

  async listTeachers(
    tenantId: string,
    query: TeacherQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    data: TeacherProfile[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const scope = await this.accessService.getQueryScope<Record<string, unknown>>(
      principal,
      'LIST',
      'Teacher',
    );

    if (scope.type === 'NONE') {
      return { data: [], total: 0, page: query.page, limit: query.limit, totalPages: 0 };
    }

    const where: Prisma.TeacherWhereInput = {
      tenantId,
      deletedAt: null,
      ...((scope.filter as Prisma.TeacherWhereInput) ?? {}),
    };

    if (query.status) {
      where.status = query.status;
    }

    if (query.search) {
      where.OR = [
        { nameEn: { contains: query.search, mode: 'insensitive' } },
        { nameBn: { contains: query.search, mode: 'insensitive' } },
        { designation: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      // Auto-sync any active Users with TEACHER role who don't yet have a Teacher profile
      const teacherUsers = await tx.user.findMany({
        where: {
          tenantId,
          status: 'ACTIVE',
          deletedAt: null,
          userRoles: {
            some: {
              role: { name: 'TEACHER' },
            },
          },
        },
        select: { id: true, fullName: true, email: true, phone: true, phoneBidx: true },
      });

      if (teacherUsers.length > 0) {
        const existingLinked = await tx.teacher.findMany({
          where: {
            tenantId,
            userId: { in: teacherUsers.map((u) => u.id) },
            deletedAt: null,
          },
          select: { userId: true },
        });
        const linkedIds = new Set(existingLinked.map((t) => t.userId).filter(Boolean));

        for (const u of teacherUsers) {
          if (!linkedIds.has(u.id)) {
            const { phone: encPhone, phoneBidx: bidx } = this.ensureEncryptedPhone(
              u.phone,
              u.phoneBidx,
            );
            await tx.teacher.create({
              data: {
                tenantId,
                userId: u.id,
                nameBn: u.fullName,
                nameEn: u.fullName,
                designation: 'Assistant Teacher',
                subjects: [],
                qualification: 'N/A',
                joiningDate: new Date(),
                phone: encPhone,
                phoneBidx: bidx,
                email: u.email,
                status: 'ACTIVE',
              },
            });
          }
        }
      }

      const records = await tx.teacher.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      });
      const total = await tx.teacher.count({ where });

      // Self-heal previously auto-synced Teacher rows that stored a plaintext phone number
      // (strictly matches plain phone format only; tampered ciphertext bundles still fail-closed).
      const plainPhonePattern = /^\+?[0-9\-\s]{7,20}$/;
      for (const r of records) {
        if (!this.isValidCiphertextBundle(r.phone) && plainPhonePattern.test(r.phone.trim())) {
          const healed = this.ensureEncryptedPhone(r.phone, null);
          await tx.teacher.update({
            where: { tenantId_id: { tenantId, id: r.id } },
            data: { phone: healed.phone, phoneBidx: healed.phoneBidx },
          });
          r.phone = healed.phone;
          r.phoneBidx = healed.phoneBidx;
        }
      }

      const data = records.map((r) => this.mapToProfile(r));
      return {
        data,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    });
  }

  async updateTeacher(
    tenantId: string,
    id: string,
    dto: UpdateTeacherDto,
    principal: AuthenticatedPrincipal,
  ): Promise<TeacherProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.teacher.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!existing) {
        throw new NotFoundException('Teacher not found');
      }

      await this.accessService.enforce(principal, 'UPDATE', 'Teacher', this.mapToProfile(existing));

      const updateData: Prisma.TeacherUpdateInput = {};

      if (dto.nameBn !== undefined) updateData.nameBn = dto.nameBn;
      if (dto.nameEn !== undefined) updateData.nameEn = dto.nameEn;
      if (dto.designation !== undefined) updateData.designation = dto.designation;
      if (dto.subjects !== undefined) updateData.subjects = dto.subjects;
      if (dto.qualification !== undefined) updateData.qualification = dto.qualification;
      if (dto.joiningDate !== undefined) updateData.joiningDate = new Date(dto.joiningDate);
      if (dto.email !== undefined) updateData.email = dto.email;
      if (dto.status !== undefined) updateData.status = dto.status;
      if (dto.userId !== undefined)
        updateData.user = dto.userId
          ? { connect: { tenantId_id: { tenantId, id: dto.userId } } }
          : { disconnect: true };

      if (dto.phone) {
        updateData.phone = this.fieldEncryption.encryptField(dto.phone);
        updateData.phoneBidx = this.fieldEncryption.blindIndex(dto.phone, 'phone');
      }

      const updated = await tx.teacher.update({
        where: { tenantId_id: { tenantId, id } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'TEACHER_UPDATED',
        entityType: 'Teacher',
        entityId: id,
        oldValues: { nameEn: existing.nameEn, status: existing.status },
        newValues: { nameEn: updated.nameEn, status: updated.status },
      });

      return this.mapToProfile(updated);
    });
  }

  async deleteTeacher(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.teacher.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!existing) {
        throw new NotFoundException('Teacher not found');
      }

      await this.accessService.enforce(principal, 'DELETE', 'Teacher', this.mapToProfile(existing));

      await tx.teacher.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date(), status: 'TERMINATED' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'TEACHER_DELETED',
        entityType: 'Teacher',
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { deletedAt: true, status: 'TERMINATED' },
      });

      return { message: 'Teacher deleted successfully' };
    });
  }

  // --- Public API Implementations ---

  async getTeacherByUserId(tenantId: string, userId: string): Promise<TeacherSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, userId, deletedAt: null },
      });
      if (!teacher) return null;
      return {
        id: teacher.id,
        tenantId: teacher.tenantId,
        userId: teacher.userId,
        nameBn: teacher.nameBn,
        nameEn: teacher.nameEn,
        designation: teacher.designation,
        phone: this.fieldEncryption.maskField(
          this.fieldEncryption.decryptField(teacher.phone),
          'phone',
        ),
        email: teacher.email,
        status: teacher.status,
      };
    });
  }

  async getTeacherById(tenantId: string, teacherId: string): Promise<TeacherSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, id: teacherId, deletedAt: null },
      });
      if (!teacher) return null;
      return {
        id: teacher.id,
        tenantId: teacher.tenantId,
        userId: teacher.userId,
        nameBn: teacher.nameBn,
        nameEn: teacher.nameEn,
        designation: teacher.designation,
        phone: this.fieldEncryption.maskField(
          this.fieldEncryption.decryptField(teacher.phone),
          'phone',
        ),
        email: teacher.email,
        status: teacher.status,
      };
    });
  }

  async getTeacherAssignedSectionIds(tenantId: string, userId: string): Promise<string[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, userId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher) return [];

      const [subjectAssignments, classTeacherSections] = await Promise.all([
        tx.sectionSubjectTeacher.findMany({
          where: { tenantId, teacherId: teacher.id, deletedAt: null },
          select: { sectionId: true },
        }),
        tx.section.findMany({
          where: { tenantId, classTeacherId: teacher.id, deletedAt: null },
          select: { id: true },
        }),
      ]);

      const sectionSet = new Set<string>();
      subjectAssignments.forEach((a) => sectionSet.add(a.sectionId));
      classTeacherSections.forEach((s) => sectionSet.add(s.id));
      return Array.from(sectionSet);
    });
  }

  async getTeacherAssignedSubjectIdsForSection(
    tenantId: string,
    userId: string,
    sectionId: string,
  ): Promise<string[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, userId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher) return [];

      const subjectAssignments = await tx.sectionSubjectTeacher.findMany({
        where: { tenantId, teacherId: teacher.id, sectionId, deletedAt: null },
        select: { subjectId: true },
      });

      return Array.from(new Set(subjectAssignments.map((a) => a.subjectId)));
    });
  }

  async getClassTeacherSectionId(tenantId: string, userId: string): Promise<string | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const teacher = await tx.teacher.findFirst({
        where: { tenantId, userId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher) return null;

      const section = await tx.section.findFirst({
        where: { tenantId, classTeacherId: teacher.id, deletedAt: null },
        select: { id: true },
      });
      return section?.id ?? null;
    });
  }
}
