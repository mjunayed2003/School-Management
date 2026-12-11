import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { GuardianRelationshipType, Prisma } from '@prisma/client';
import { AccessService } from '../../core/access/access.service.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import type {
  CreateGuardianDto,
  GuardianQueryDto,
  LinkStudentDto,
  UpdateGuardianDto,
} from './dto/guardian.dto.js';
import { GuardianAccessPolicy } from './guardian.policy.js';
import type { GuardiansPublicService, GuardianSummary } from './guardians.public-api.js';
import type { GuardianProfile, SiblingSummary } from './guardians.types.js';

@Injectable()
export class GuardiansService implements GuardiansPublicService, OnModuleInit {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccessService)
    private readonly accessService: AccessService,
    @Inject(GuardianAccessPolicy)
    private readonly guardianPolicy: GuardianAccessPolicy,
  ) {}

  onModuleInit(): void {
    this.accessService.registerPolicy(this.guardianPolicy);
  }

  private mapToProfile(guardian: {
    id: string;
    tenantId: string;
    userId: string | null;
    nameBn: string | null;
    nameEn: string;
    relationshipType: GuardianRelationshipType;
    phone: string;
    phoneBidx: string;
    email: string | null;
    occupation: string | null;
    nid: string | null;
    nidBidx: string | null;
    address: unknown;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
  }): GuardianProfile {
    const rawPhone = this.fieldEncryption.decryptField(guardian.phone);
    const maskedPhone = this.fieldEncryption.maskField(rawPhone, 'phone');

    let maskedNid: string | null = null;
    if (guardian.nid) {
      const rawNid = this.fieldEncryption.decryptField(guardian.nid);
      maskedNid = this.fieldEncryption.maskField(rawNid, 'nid');
    }

    return {
      id: guardian.id,
      tenantId: guardian.tenantId,
      userId: guardian.userId,
      nameBn: guardian.nameBn,
      nameEn: guardian.nameEn,
      relationshipType: guardian.relationshipType,
      phone: maskedPhone,
      email: guardian.email,
      occupation: guardian.occupation,
      nid: maskedNid,
      address: guardian.address as Record<string, unknown> | null,
      createdAt: guardian.createdAt.toISOString(),
      updatedAt: guardian.updatedAt.toISOString(),
      deletedAt: guardian.deletedAt ? guardian.deletedAt.toISOString() : null,
    };
  }

  async createGuardian(
    tenantId: string,
    dto: CreateGuardianDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<GuardianProfile> {
    const encryptedPhone = this.fieldEncryption.encryptField(dto.phone);
    const phoneBidx = this.fieldEncryption.blindIndex(dto.phone, 'phone');

    const encryptedNid = dto.nid ? this.fieldEncryption.encryptField(dto.nid) : null;
    const nidBidx = dto.nid ? this.fieldEncryption.blindIndex(dto.nid, 'nid') : null;

    return this.tenantDb.run(tenantId, async (tx) => {
      if (dto.userId) {
        const existingUser = await tx.guardian.findFirst({
          where: { tenantId, userId: dto.userId, deletedAt: null },
        });
        if (existingUser) {
          throw new BadRequestException(
            'A guardian profile is already linked to this user account',
          );
        }
      }

      const guardian = await tx.guardian.create({
        data: {
          tenantId,
          userId: dto.userId ?? null,
          nameBn: dto.nameBn ?? null,
          nameEn: dto.nameEn,
          relationshipType: dto.relationshipType,
          phone: encryptedPhone,
          phoneBidx,
          email: dto.email ?? null,
          occupation: dto.occupation ?? null,
          nid: encryptedNid,
          nidBidx,
          address: dto.address ? (dto.address as Prisma.InputJsonValue) : Prisma.JsonNull,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal?.userId ?? null,
        actorRole: principal?.role ?? null,
        action: 'GUARDIAN_CREATED',
        entityType: 'Guardian',
        entityId: guardian.id,
        oldValues: null,
        newValues: {
          nameEn: guardian.nameEn,
          relationshipType: guardian.relationshipType,
        },
      });

      return this.mapToProfile(guardian);
    });
  }

  async getGuardian(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<GuardianProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const guardian = await tx.guardian.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!guardian) {
        throw new NotFoundException('Guardian not found');
      }

      const profile = this.mapToProfile(guardian);
      return this.accessService.enforce(principal, 'READ', 'Guardian', profile);
    });
  }

  async listGuardians(
    tenantId: string,
    query: GuardianQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    data: GuardianProfile[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const scope = await this.accessService.getQueryScope<Record<string, unknown>>(
      principal,
      'LIST',
      'Guardian',
    );

    if (scope.type === 'NONE') {
      return { data: [], total: 0, page: query.page, limit: query.limit, totalPages: 0 };
    }

    const where: Prisma.GuardianWhereInput = {
      tenantId,
      deletedAt: null,
      ...((scope.filter as Prisma.GuardianWhereInput) ?? {}),
    };

    if (query.phone) {
      const bidx = this.fieldEncryption.blindIndex(query.phone, 'phone');
      where.phoneBidx = bidx;
    }

    if (query.search) {
      where.OR = [
        { nameEn: { contains: query.search, mode: 'insensitive' } },
        { nameBn: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const [records, total] = await Promise.all([
        tx.guardian.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
        }),
        tx.guardian.count({ where }),
      ]);

      const guardianIds = records.map((g) => g.id);
      const countMap = new Map<string, number>();

      if (guardianIds.length > 0 && typeof tx.studentGuardian?.findMany === 'function') {
        const links = await tx.studentGuardian.findMany({
          where: {
            tenantId,
            guardianId: { in: guardianIds },
            deletedAt: null,
          },
          select: { guardianId: true },
        });
        for (const link of links) {
          countMap.set(link.guardianId, (countMap.get(link.guardianId) ?? 0) + 1);
        }
      }

      const data = records.map((g) => ({
        ...this.mapToProfile(g),
        linkedStudentsCount: countMap.get(g.id) ?? 0,
      }));
      return {
        data,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      };
    });
  }

  async updateGuardian(
    tenantId: string,
    id: string,
    dto: UpdateGuardianDto,
    principal: AuthenticatedPrincipal,
  ): Promise<GuardianProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.guardian.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!existing) {
        throw new NotFoundException('Guardian not found');
      }

      await this.accessService.enforce(
        principal,
        'UPDATE',
        'Guardian',
        this.mapToProfile(existing),
      );

      const updateData: Prisma.GuardianUpdateInput = {};

      if (dto.nameBn !== undefined) updateData.nameBn = dto.nameBn;
      if (dto.nameEn !== undefined) updateData.nameEn = dto.nameEn;
      if (dto.relationshipType !== undefined) updateData.relationshipType = dto.relationshipType;
      if (dto.email !== undefined) updateData.email = dto.email;
      if (dto.occupation !== undefined) updateData.occupation = dto.occupation;
      if (dto.address !== undefined) {
        updateData.address = dto.address ? (dto.address as Prisma.InputJsonValue) : Prisma.JsonNull;
      }
      if (dto.userId !== undefined) {
        updateData.user = dto.userId
          ? { connect: { tenantId_id: { tenantId, id: dto.userId } } }
          : { disconnect: true };
      }

      if (dto.phone) {
        updateData.phone = this.fieldEncryption.encryptField(dto.phone);
        updateData.phoneBidx = this.fieldEncryption.blindIndex(dto.phone, 'phone');
      }

      if (dto.nid) {
        updateData.nid = this.fieldEncryption.encryptField(dto.nid);
        updateData.nidBidx = this.fieldEncryption.blindIndex(dto.nid, 'nid');
      }

      const updated = await tx.guardian.update({
        where: { tenantId_id: { tenantId, id } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'GUARDIAN_UPDATED',
        entityType: 'Guardian',
        entityId: id,
        oldValues: { nameEn: existing.nameEn },
        newValues: { nameEn: updated.nameEn },
      });

      return this.mapToProfile(updated);
    });
  }

  async deleteGuardian(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.guardian.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!existing) {
        throw new NotFoundException('Guardian not found');
      }

      await this.accessService.enforce(
        principal,
        'DELETE',
        'Guardian',
        this.mapToProfile(existing),
      );

      await tx.guardian.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'GUARDIAN_DELETED',
        entityType: 'Guardian',
        entityId: id,
        oldValues: { nameEn: existing.nameEn },
        newValues: { deletedAt: true },
      });

      return { message: 'Guardian deleted successfully' };
    });
  }

  async linkStudent(
    tenantId: string,
    guardianId: string,
    dto: LinkStudentDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<{ message: string; linkId: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const [guardian, student] = await Promise.all([
        tx.guardian.findFirst({ where: { tenantId, id: guardianId, deletedAt: null } }),
        tx.student.findFirst({ where: { tenantId, id: dto.studentId, deletedAt: null } }),
      ]);

      if (!guardian) throw new NotFoundException('Guardian not found');
      if (!student) throw new NotFoundException('Student not found');

      // If marked as primary, unmark other primary guardians for this student
      if (dto.isPrimary) {
        await tx.studentGuardian.updateMany({
          where: { tenantId, studentId: dto.studentId, isPrimary: true },
          data: { isPrimary: false },
        });
      }

      // Upsert student-guardian link
      const link = await tx.studentGuardian.upsert({
        where: {
          tenantId_studentId_guardianId: {
            tenantId,
            studentId: dto.studentId,
            guardianId,
          },
        },
        update: {
          relationship: dto.relationship,
          isPrimary: dto.isPrimary,
          isEmergencyContact: dto.isEmergencyContact,
          deletedAt: null,
        },
        create: {
          tenantId,
          studentId: dto.studentId,
          guardianId,
          relationship: dto.relationship,
          isPrimary: dto.isPrimary,
          isEmergencyContact: dto.isEmergencyContact,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal?.userId ?? null,
        actorRole: principal?.role ?? null,
        action: 'GUARDIAN_STUDENT_LINKED',
        entityType: 'StudentGuardian',
        entityId: link.id,
        oldValues: null,
        newValues: {
          studentId: dto.studentId,
          guardianId,
          relationship: dto.relationship,
          isPrimary: dto.isPrimary,
        },
      });

      return { message: 'Student linked to guardian successfully', linkId: link.id };
    });
  }

  async unlinkStudent(
    tenantId: string,
    guardianId: string,
    studentId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<{ message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const link = await tx.studentGuardian.findFirst({
        where: { tenantId, guardianId, studentId, deletedAt: null },
      });

      if (!link) {
        throw new NotFoundException('Student-guardian link not found');
      }

      await tx.studentGuardian.update({
        where: { tenantId_id: { tenantId, id: link.id } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal?.userId ?? null,
        actorRole: principal?.role ?? null,
        action: 'GUARDIAN_STUDENT_UNLINKED',
        entityType: 'StudentGuardian',
        entityId: link.id,
        oldValues: { studentId, guardianId },
        newValues: { deletedAt: true },
      });

      return { message: 'Student unlinked from guardian successfully' };
    });
  }

  // --- Public API Implementations ---

  async getGuardianByUserId(tenantId: string, userId: string): Promise<GuardianSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const guardian = await tx.guardian.findFirst({
        where: { tenantId, userId, deletedAt: null },
      });
      if (!guardian) return null;
      return {
        id: guardian.id,
        tenantId: guardian.tenantId,
        userId: guardian.userId,
        nameEn: guardian.nameEn,
        nameBn: guardian.nameBn,
        relationshipType: guardian.relationshipType,
        phone: this.fieldEncryption.maskField(
          this.fieldEncryption.decryptField(guardian.phone),
          'phone',
        ),
        email: guardian.email,
      };
    });
  }

  async getGuardianById(tenantId: string, guardianId: string): Promise<GuardianSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const guardian = await tx.guardian.findFirst({
        where: { tenantId, id: guardianId, deletedAt: null },
      });
      if (!guardian) return null;
      return {
        id: guardian.id,
        tenantId: guardian.tenantId,
        userId: guardian.userId,
        nameEn: guardian.nameEn,
        nameBn: guardian.nameBn,
        relationshipType: guardian.relationshipType,
        phone: this.fieldEncryption.maskField(
          this.fieldEncryption.decryptField(guardian.phone),
          'phone',
        ),
        email: guardian.email,
      };
    });
  }

  async getLinkedStudentIdsForGuardian(tenantId: string, userId: string): Promise<string[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const guardian = await tx.guardian.findFirst({
        where: { tenantId, userId, deletedAt: null },
        select: { id: true },
      });
      if (!guardian) return [];

      const links = await tx.studentGuardian.findMany({
        where: { tenantId, guardianId: guardian.id, deletedAt: null },
        select: { studentId: true },
      });

      return links.map((l) => l.studentId);
    });
  }

  /**
   * Sibling Derivation Algorithm:
   * Siblings are identified as students who share one or more active guardians
   * within the same tenant.
   */
  async getStudentSiblings(
    tenantId: string,
    studentId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<SiblingSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 0. Verify student exists in tenant
      const student = await tx.student.findFirst({
        where: { tenantId, id: studentId, deletedAt: null },
      });
      if (!student) {
        throw new NotFoundException('Student not found');
      }

      // Check object-level authorization if principal provided
      if (principal) {
        const role = (principal.role ?? '').toUpperCase();
        const isAdminOrStaff =
          role === 'SUPER_ADMIN' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'ACCOUNTANT';

        if (!isAdminOrStaff) {
          if (role === 'STUDENT') {
            if (student.userId !== principal.userId) {
              throw new NotFoundException('Student not found');
            }
          } else if (role === 'GUARDIAN') {
            const guardian = await tx.guardian.findFirst({
              where: { tenantId, userId: principal.userId, deletedAt: null },
              select: { id: true },
            });
            if (!guardian) throw new NotFoundException('Student not found');

            const isLinked = await tx.studentGuardian.findFirst({
              where: { tenantId, studentId, guardianId: guardian.id, deletedAt: null },
            });
            if (!isLinked) {
              throw new NotFoundException('Student not found');
            }
          } else {
            throw new NotFoundException('Student not found');
          }
        }
      }

      // 1. Get all active guardians linked to this student
      const studentLinks = await tx.studentGuardian.findMany({
        where: { tenantId, studentId, deletedAt: null },
        select: { guardianId: true },
      });

      if (studentLinks.length === 0) {
        return [];
      }

      const guardianIds = studentLinks.map((l) => l.guardianId);

      // 2. Find other students sharing any of these guardians
      const siblingLinks = await tx.studentGuardian.findMany({
        where: {
          tenantId,
          guardianId: { in: guardianIds },
          studentId: { not: studentId },
          deletedAt: null,
        },
        select: {
          studentId: true,
          guardianId: true,
        },
      });

      if (siblingLinks.length === 0) {
        return [];
      }

      // Group shared guardian IDs per sibling student ID
      const siblingGuardianMap = new Map<string, string[]>();
      for (const link of siblingLinks) {
        const existing = siblingGuardianMap.get(link.studentId) ?? [];
        existing.push(link.guardianId);
        siblingGuardianMap.set(link.studentId, existing);
      }

      const siblingStudentIds = Array.from(siblingGuardianMap.keys());

      // 3. Load student profiles for the siblings
      const siblingStudents = await tx.student.findMany({
        where: {
          tenantId,
          id: { in: siblingStudentIds },
          deletedAt: null,
        },
        select: {
          id: true,
          studentCode: true,
          nameEn: true,
          nameBn: true,
          dateOfBirth: true,
          gender: true,
          currentLevelId: true,
          currentSectionId: true,
          currentRollNumber: true,
        },
      });

      return siblingStudents.map((s) => ({
        studentId: s.id,
        studentCode: s.studentCode,
        nameEn: s.nameEn,
        nameBn: s.nameBn,
        dateOfBirth: s.dateOfBirth.toISOString().split('T')[0]!,
        gender: s.gender,
        currentLevelId: s.currentLevelId,
        currentSectionId: s.currentSectionId,
        currentRollNumber: s.currentRollNumber,
        sharedGuardianIds: siblingGuardianMap.get(s.id) ?? [],
      }));
    });
  }
}
