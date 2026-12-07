import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { GuardianRelationshipType, Prisma, type StudentStatus } from '@prisma/client';
import type { Guardian, Student, StudentGuardian } from '@prisma/client';
import { AccessService } from '../../core/access/access.service.js';
import { AuditService } from '../../core/audit/audit.service.js';
import { TenantDbService } from '../../core/database/tenant-db.service.js';
import { normalizePhoneNumber } from '../../core/security/field-encryption/blind-index.js';
import { FieldEncryptionService } from '../../core/security/field-encryption/field-encryption.service.js';
import { PiiRevealService } from '../../core/security/field-encryption/pii-reveal.service.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { AuthPublicService } from '../auth/auth.public-api.js';
import type { GuardiansPublicService } from '../guardians/guardians.public-api.js';
import type {
  CreateStudentDto,
  EnrollStudentDto,
  StudentQueryDto,
  UpdateStudentDto,
} from './dto/student.dto.js';
import { StudentAccessPolicy } from './student.policy.js';
import type { StudentsPublicService, StudentSummary } from './students.public-api.js';
import type {
  DuplicateDetectionResult,
  StudentEnrollmentRecord,
  StudentProfile,
} from './students.types.js';

@Injectable()
export class StudentsService implements StudentsPublicService, OnModuleInit {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject(PiiRevealService)
    private readonly piiRevealService: PiiRevealService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AccessService)
    private readonly accessService: AccessService,
    @Inject(StudentAccessPolicy)
    private readonly studentPolicy: StudentAccessPolicy,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
    @Optional()
    @Inject(AuthPublicService)
    private readonly authPublicService?: AuthPublicService,
  ) {}

  onModuleInit(): void {
    this.accessService.registerPolicy(this.studentPolicy);
  }

  private isTeacherRole(principal: AuthenticatedPrincipal): boolean {
    const role = (principal.role ?? '').toUpperCase();
    return role === 'TEACHER' || role === 'CLASS_TEACHER';
  }

  private async getTeacherGuidedSectionIds(
    tx: Prisma.TransactionClient,
    tenantId: string,
    userId: string,
  ): Promise<string[]> {
    if (!tx.teacher?.findFirst || !tx.section?.findMany) {
      return [];
    }
    const teacher = await tx.teacher.findFirst({
      where: { tenantId, userId, deletedAt: null },
      select: { id: true },
    });
    if (!teacher) return [];

    const guidedSections = await tx.section.findMany({
      where: { tenantId, classTeacherId: teacher.id, deletedAt: null },
      select: { id: true },
    });
    return guidedSections.map((s) => s.id);
  }

  /**
   * Guide Teachers may ONLY view student name, mobile number, father's name, and address
   * (plus class/section/roll/ID). All other fields (birthRegNo, DOB, religion, bloodGroup,
   * motherName, previousInstitution, guardian email) are strictly stripped.
   */
  private toGuideTeacherProfile(profile: StudentProfile): StudentProfile {
    const rawAddr = profile.address ?? null;
    const safeAddress: Record<string, unknown> | null =
      rawAddr && typeof rawAddr === 'object'
        ? {
            ...(typeof rawAddr.present === 'string' && rawAddr.present.trim()
              ? { present: rawAddr.present.trim() }
              : {}),
            ...(typeof rawAddr.permanent === 'string' && rawAddr.permanent.trim()
              ? { permanent: rawAddr.permanent.trim() }
              : {}),
          }
        : null;

    const primaryGuardian = profile.guardians?.find((g) => g.isPrimary) ?? profile.guardians?.[0];

    return {
      ...profile,
      dateOfBirth: '',
      religion: null,
      bloodGroup: null,
      birthRegNo: '',
      motherName: null,
      previousInstitution: null,
      photoUrl: null,
      categoryId: null,
      address: safeAddress && Object.keys(safeAddress).length > 0 ? safeAddress : null,
      guardians: primaryGuardian
        ? [
            {
              guardianId: primaryGuardian.guardianId,
              relationship: primaryGuardian.relationship,
              isPrimary: primaryGuardian.isPrimary,
              isEmergencyContact: primaryGuardian.isEmergencyContact,
              nameEn: primaryGuardian.nameEn,
              nameBn: primaryGuardian.nameBn ?? null,
              email: null,
              phone: primaryGuardian.phone,
            },
          ]
        : [],
      canViewProfile: true,
    };
  }

  /**
   * Subject Teachers who are NOT the Guide Teacher for a student's section only receive
   * minimal class-roster fields (ID, name, class/section/roll) for taking attendance.
   */
  private toSubjectTeacherRosterRow(profile: StudentProfile): StudentProfile {
    return {
      ...profile,
      fatherName: null,
      motherName: null,
      dateOfBirth: '',
      religion: null,
      bloodGroup: null,
      birthRegNo: '',
      address: null,
      photoUrl: null,
      categoryId: null,
      previousInstitution: null,
      guardians: [],
      canViewProfile: false,
    };
  }

  private canViewUnmaskedStudentPii(principal: AuthenticatedPrincipal): boolean {
    const role = (principal.role ?? '').toUpperCase();
    return (
      role === 'SUPER_ADMIN' ||
      role === 'OWNER' ||
      role === 'PRINCIPAL' ||
      role === 'HEADMASTER' ||
      role === 'ADMIN'
    );
  }

  private mapToProfile(
    student: Student,
    guardians: (StudentGuardian & { guardian?: Guardian | null })[] = [],
    options?: { unmaskPii?: boolean },
  ): StudentProfile {
    const unmaskPii = Boolean(options?.unmaskPii);
    const rawBirthRegNo = this.fieldEncryption.decryptField(student.birthRegNo);
    const displayBirthRegNo = unmaskPii
      ? rawBirthRegNo
      : this.fieldEncryption.maskField(rawBirthRegNo, 'birth_reg_no');

    const addressObj =
      student.address && typeof student.address === 'object' && !Array.isArray(student.address)
        ? (student.address as Record<string, unknown>)
        : null;
    const fatherGuardian = guardians.find((g) => g.relationship?.toUpperCase() === 'FATHER');
    const motherGuardian = guardians.find((g) => g.relationship?.toUpperCase() === 'MOTHER');
    const fatherName =
      typeof addressObj?.fatherName === 'string' && addressObj.fatherName.trim()
        ? addressObj.fatherName.trim()
        : (fatherGuardian?.guardian?.nameEn ?? fatherGuardian?.guardian?.nameBn ?? null);
    const motherName =
      typeof addressObj?.motherName === 'string' && addressObj.motherName.trim()
        ? addressObj.motherName.trim()
        : (motherGuardian?.guardian?.nameEn ?? motherGuardian?.guardian?.nameBn ?? null);

    return {
      id: student.id,
      tenantId: student.tenantId,
      userId: student.userId,
      studentCode: student.studentCode,
      nameBn: student.nameBn,
      nameEn: student.nameEn,
      nameAr: student.nameAr,
      fatherName,
      motherName,
      dateOfBirth: student.dateOfBirth.toISOString().split('T')[0]!,
      gender: student.gender,
      religion: student.religion,
      bloodGroup: student.bloodGroup,
      birthRegNo: displayBirthRegNo,
      address: addressObj,
      photoUrl: student.photoUrl,
      categoryId: student.categoryId,
      previousInstitution: student.previousInstitution,
      status: student.status,
      currentAcademicYearId: student.currentAcademicYearId,
      currentLevelId: student.currentLevelId,
      currentSectionId: student.currentSectionId,
      currentRollNumber: student.currentRollNumber,
      guardians: guardians.map((g) => {
        const rawPhone = g.guardian ? this.fieldEncryption.decryptField(g.guardian.phone) : '';
        return {
          guardianId: g.guardianId,
          relationship: g.relationship,
          isPrimary: g.isPrimary,
          isEmergencyContact: g.isEmergencyContact,
          nameEn: g.guardian?.nameEn ?? '',
          nameBn: g.guardian?.nameBn ?? null,
          email: g.guardian?.email ?? null,
          phone: rawPhone
            ? unmaskPii
              ? rawPhone
              : this.fieldEncryption.maskField(rawPhone, 'phone')
            : '',
        };
      }),
      createdAt: student.createdAt.toISOString(),
      updatedAt: student.updatedAt.toISOString(),
      deletedAt: student.deletedAt ? student.deletedAt.toISOString() : null,
    };
  }

  /**
   * Generates a configurable student code (e.g. STU-2026-0001).
   */
  async generateStudentCode(tx: Prisma.TransactionClient, tenantId: string): Promise<string> {
    const currentYear = new Date().getFullYear();
    const count = await tx.student.count({
      where: { tenantId },
    });
    const seq = String(count + 1).padStart(4, '0');
    return `STU-${currentYear}-${seq}`;
  }

  /**
   * Duplicate detection warning on birth registration blind index
   * and on name + DOB + guardian phone blind index.
   */
  async checkDuplicate(
    tx: Prisma.TransactionClient,
    tenantId: string,
    params: {
      birthRegNo: string;
      nameEn: string;
      nameBn: string;
      dateOfBirth: string;
      guardianPhone?: string | undefined;
    },
  ): Promise<DuplicateDetectionResult> {
    const warnings: string[] = [];
    let existingStudentId: string | undefined;
    let existingStudentCode: string | undefined;

    // 1. Check Birth Registration Number blind index
    const birthRegNoBidx = this.fieldEncryption.blindIndex(params.birthRegNo, 'birth_reg_no');
    const existingByBrn = await tx.student.findFirst({
      where: {
        tenantId,
        birthRegNoBidx,
        deletedAt: null,
      },
      select: { id: true, studentCode: true },
    });

    if (existingByBrn) {
      warnings.push(
        `Duplicate detected: A student with identical birth registration number is already registered (${existingByBrn.studentCode})`,
      );
      existingStudentId = existingByBrn.id;
      existingStudentCode = existingByBrn.studentCode;
    }

    // 2. Check Name + Date of Birth + Guardian Phone
    if (params.guardianPhone) {
      const guardianPhoneBidx = this.fieldEncryption.blindIndex(params.guardianPhone, 'phone');
      const guardiansWithPhone = await tx.guardian.findMany({
        where: { tenantId, phoneBidx: guardianPhoneBidx, deletedAt: null },
        select: { id: true },
      });

      if (guardiansWithPhone.length > 0) {
        const guardianIds = guardiansWithPhone.map((g) => g.id);
        const dobDate = new Date(params.dateOfBirth);

        const possibleDuplicates = await tx.student.findMany({
          where: {
            tenantId,
            dateOfBirth: dobDate,
            deletedAt: null,
            guardians: {
              some: {
                guardianId: { in: guardianIds },
                deletedAt: null,
              },
            },
            OR: [
              { nameEn: { equals: params.nameEn, mode: 'insensitive' } },
              { nameBn: { equals: params.nameBn } },
            ],
          },
          select: { id: true, studentCode: true },
        });

        if (possibleDuplicates.length > 0) {
          const dup = possibleDuplicates[0]!;
          warnings.push(
            `Duplicate detected: Matching name, date of birth, and guardian phone found (${dup.studentCode})`,
          );
          if (!existingStudentId) {
            existingStudentId = dup.id;
            existingStudentCode = dup.studentCode;
          }
        }
      }
    }

    return {
      isDuplicate: warnings.length > 0,
      warnings,
      existingStudentId,
      existingStudentCode,
    };
  }

  async createStudent(
    tenantId: string,
    dto: CreateStudentDto,
    principal?: AuthenticatedPrincipal,
  ): Promise<StudentProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Duplicate detection check
      const duplicateResult = await this.checkDuplicate(tx, tenantId, {
        birthRegNo: dto.birthRegNo,
        nameEn: dto.nameEn,
        nameBn: dto.nameBn,
        dateOfBirth: dto.dateOfBirth,
        guardianPhone: dto.guardianPhone,
      });

      if (duplicateResult.isDuplicate && !dto.allowDuplicate) {
        throw new ConflictException({
          message: 'Potential duplicate student detected',
          warnings: duplicateResult.warnings,
          existingStudentId: duplicateResult.existingStudentId,
          existingStudentCode: duplicateResult.existingStudentCode,
        });
      }

      // 2. Validate section & academic year exist
      const section = await tx.section.findFirst({
        where: { tenantId, id: dto.sectionId, deletedAt: null },
      });
      if (!section) {
        throw new NotFoundException('Section not found');
      }

      // 3. Generate student code if not provided
      const studentCode = dto.studentCode || (await this.generateStudentCode(tx, tenantId));

      // 4. Encrypt sensitive birth registration number
      const encryptedBirthRegNo = this.fieldEncryption.encryptField(dto.birthRegNo);
      const birthRegNoBidx = this.fieldEncryption.blindIndex(dto.birthRegNo, 'birth_reg_no');
      const dateOfBirth = new Date(dto.dateOfBirth);

      // 5. Create student profile
      const initialAddress: Record<string, unknown> = {
        ...(dto.address ?? {}),
        ...(dto.fatherName !== undefined ? { fatherName: dto.fatherName } : {}),
        ...(dto.motherName !== undefined ? { motherName: dto.motherName } : {}),
      };

      const student = await tx.student.create({
        data: {
          tenantId,
          userId: dto.userId ?? null,
          studentCode,
          nameBn: dto.nameBn,
          nameEn: dto.nameEn,
          nameAr: dto.nameAr ?? null,
          dateOfBirth,
          gender: dto.gender,
          religion: dto.religion ?? null,
          bloodGroup: dto.bloodGroup ?? null,
          birthRegNo: encryptedBirthRegNo,
          birthRegNoBidx,
          address:
            Object.keys(initialAddress).length > 0
              ? (initialAddress as Prisma.InputJsonValue)
              : Prisma.JsonNull,
          photoUrl: dto.photoUrl ?? null,
          categoryId: dto.categoryId ?? null,
          previousInstitution: dto.previousInstitution ?? null,
          status: 'ACTIVE',
          currentAcademicYearId: dto.academicYearId,
          currentLevelId: dto.levelId,
          currentSectionId: dto.sectionId,
          currentRollNumber: dto.rollNumber,
        },
      });

      // 6. Record initial annual enrollment in history table (Rule: never overwritten)
      await tx.studentEnrollment.create({
        data: {
          tenantId,
          studentId: student.id,
          academicYearId: dto.academicYearId,
          levelId: dto.levelId,
          sectionId: dto.sectionId,
          rollNumber: dto.rollNumber,
          status: 'ACTIVE',
          sessionStart: new Date(),
        },
      });

      // 7. Link existing guardian OR auto-provision Guardian + GUARDIAN User account
      let guardianAccount: StudentProfile['guardianAccount'];

      if (dto.guardianId) {
        await tx.studentGuardian.create({
          data: {
            tenantId,
            studentId: student.id,
            guardianId: dto.guardianId,
            relationship: 'PRIMARY',
            isPrimary: true,
            isEmergencyContact: true,
          },
        });
      } else if (dto.guardianPhone) {
        const normalizedPhone = normalizePhoneNumber(dto.guardianPhone);
        const normalizedEmail = dto.guardianEmail ? dto.guardianEmail.trim().toLowerCase() : null;
        const encryptedPhone = this.fieldEncryption.encryptField(
          normalizedPhone || dto.guardianPhone,
        );
        const phoneBidx = this.fieldEncryption.blindIndex(
          normalizedPhone || dto.guardianPhone,
          'phone',
        );

        const defaultGuardianNameEn = `Guardian of ${dto.nameEn}`.slice(0, 150);
        const defaultGuardianNameBn = dto.nameBn ? `${dto.nameBn} এর অভিভাবক`.slice(0, 150) : null;

        let provisionedUser:
          | {
              userId: string;
              created: boolean;
              loginIdentifier: string;
              email: string | null;
              temporaryPassword?: string;
            }
          | undefined;

        if (this.authPublicService && /^01[3-9]\d{8}$/.test(normalizedPhone)) {
          provisionedUser = await this.authPublicService.provisionGuardianUser(tx, {
            tenantId,
            fullName: defaultGuardianNameEn,
            phone: normalizedPhone,
            email: normalizedEmail,
            actorUserId: principal?.userId ?? null,
            actorRole: principal?.role ?? null,
          });
        }

        let guardian = await tx.guardian.findFirst({
          where: { tenantId, phoneBidx, deletedAt: null },
        });

        if (guardian) {
          const guardianUpdates: { userId?: string; email?: string } = {};
          if (!guardian.userId && provisionedUser?.userId) {
            guardianUpdates.userId = provisionedUser.userId;
          }
          if (!guardian.email && normalizedEmail) {
            guardianUpdates.email = normalizedEmail;
          }
          if (Object.keys(guardianUpdates).length > 0) {
            guardian = await tx.guardian.update({
              where: { tenantId_id: { tenantId, id: guardian.id } },
              data: guardianUpdates,
            });
          }
        } else {
          guardian = await tx.guardian.create({
            data: {
              tenantId,
              userId: provisionedUser?.userId ?? null,
              nameEn: defaultGuardianNameEn,
              nameBn: defaultGuardianNameBn,
              relationshipType: GuardianRelationshipType.LEGAL_GUARDIAN,
              phone: encryptedPhone,
              phoneBidx,
              email: normalizedEmail,
            },
          });
        }

        await tx.studentGuardian.create({
          data: {
            tenantId,
            studentId: student.id,
            guardianId: guardian.id,
            relationship: 'PRIMARY',
            isPrimary: true,
            isEmergencyContact: true,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal?.userId ?? null,
          actorRole: principal?.role ?? null,
          action: 'GUARDIAN_AUTO_LINKED',
          entityType: 'StudentGuardian',
          entityId: student.id,
          oldValues: null,
          newValues: {
            guardianId: guardian.id,
            userAccountProvisioned: Boolean(provisionedUser?.created),
            hasEmail: Boolean(guardian.email),
          },
        });

        guardianAccount = {
          guardianId: guardian.id,
          userId: guardian.userId ?? provisionedUser?.userId ?? null,
          loginIdentifier:
            provisionedUser?.loginIdentifier ?? (normalizedPhone || dto.guardianPhone),
          email: guardian.email ?? provisionedUser?.email ?? null,
          isNewAccount: Boolean(provisionedUser?.created),
          ...(provisionedUser?.temporaryPassword
            ? { temporaryPassword: provisionedUser.temporaryPassword }
            : {}),
        };
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal?.userId ?? null,
        actorRole: principal?.role ?? null,
        action: 'STUDENT_ADMITTED',
        entityType: 'Student',
        entityId: student.id,
        oldValues: null,
        newValues: {
          studentCode: student.studentCode,
          nameEn: student.nameEn,
          sectionId: dto.sectionId,
          rollNumber: dto.rollNumber,
        },
      });

      const loaded = await tx.student.findUnique({
        where: { tenantId_id: { tenantId, id: student.id } },
        include: {
          guardians: {
            where: { deletedAt: null },
            include: { guardian: true },
          },
        },
      });

      const profile = loaded
        ? this.mapToProfile(loaded, loaded.guardians ?? [])
        : this.mapToProfile(student, []);

      if (guardianAccount) {
        profile.guardianAccount = guardianAccount;
      }

      return profile;
    });
  }

  async getStudent(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: {
          guardians: {
            where: { deletedAt: null },
            include: { guardian: true },
          },
        },
      });

      if (!student) {
        throw new NotFoundException('Student not found');
      }

      if (this.isTeacherRole(principal)) {
        // 1. First enforce object-level section scope (throws 404 NotFoundException on unassigned sections to prevent IDOR enumeration)
        const baseProfile = this.mapToProfile(student, student.guardians ?? [], {
          unmaskPii: true,
        });
        const authorizedProfile = await this.accessService.enforce(
          principal,
          'READ',
          'Student',
          baseProfile,
        );

        // 2. Then enforce Guide Teacher requirement for viewing student contact/profile details
        const guidedSectionIds = await this.getTeacherGuidedSectionIds(
          tx,
          tenantId,
          principal.userId,
        );
        if (!student.currentSectionId || !guidedSectionIds.includes(student.currentSectionId)) {
          throw new ForbiddenException(
            'Access denied: Only the assigned Guide Teacher can view student profile information',
          );
        }

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STUDENT_PII_VIEWED',
          entityType: 'Student',
          entityId: student.id,
          oldValues: null,
          newValues: {
            fieldsViewed: ['guardianPhone', 'fatherName', 'address'],
            reason: 'Guide teacher student contact view',
          },
        });

        return this.toGuideTeacherProfile(authorizedProfile);
      }

      const unmaskPii = this.canViewUnmaskedStudentPii(principal);
      const profile = this.mapToProfile(student, student.guardians ?? [], { unmaskPii });
      const authorizedProfile = await this.accessService.enforce(
        principal,
        'READ',
        'Student',
        profile,
      );

      if (unmaskPii) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          actorRole: principal.role,
          action: 'STUDENT_PII_VIEWED',
          entityType: 'Student',
          entityId: student.id,
          oldValues: null,
          newValues: {
            fieldsViewed: ['birthRegNo', 'guardianPhone'],
            reason: 'Direct administrative profile view',
          },
        });
      }

      return { ...authorizedProfile, canViewProfile: true };
    });
  }

  async listStudents(
    tenantId: string,
    query: StudentQueryDto,
    principal: AuthenticatedPrincipal,
  ): Promise<{
    data: StudentProfile[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const scope = await this.accessService.getQueryScope<Record<string, unknown>>(
      principal,
      'LIST',
      'Student',
    );

    if (scope.type === 'NONE') {
      return { data: [], total: 0, page: query.page, limit: query.limit, totalPages: 0 };
    }

    const where: Prisma.StudentWhereInput = {
      tenantId,
      deletedAt: null,
      ...((scope.filter as Prisma.StudentWhereInput) ?? {}),
    };

    if (query.status) {
      where.status = query.status;
    }
    if (query.levelId) {
      where.currentLevelId = query.levelId;
    }
    if (query.sectionId) {
      where.currentSectionId = query.sectionId;
    }
    if (query.academicYearId) {
      where.currentAcademicYearId = query.academicYearId;
    }

    if (query.search) {
      where.OR = [
        { nameEn: { contains: query.search, mode: 'insensitive' } },
        { nameBn: { contains: query.search, mode: 'insensitive' } },
        { studentCode: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const page = Math.max(1, query.page);
    const limit = Math.min(100, Math.max(1, query.limit));
    const skip = (page - 1) * limit;

    return this.tenantDb.run(tenantId, async (tx) => {
      const [records, total] = await Promise.all([
        tx.student.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            guardians: {
              where: { deletedAt: null },
              include: { guardian: true },
            },
          },
        }),
        tx.student.count({ where }),
      ]);

      const isTeacher = this.isTeacherRole(principal);
      const guidedSectionIds = isTeacher
        ? await this.getTeacherGuidedSectionIds(tx, tenantId, principal.userId)
        : [];

      const data = records.map((s) => {
        const mapped = this.mapToProfile(s, s.guardians ?? []);
        if (!isTeacher) {
          return { ...mapped, canViewProfile: true };
        }
        if (s.currentSectionId && guidedSectionIds.includes(s.currentSectionId)) {
          return this.toGuideTeacherProfile(mapped);
        }
        return this.toSubjectTeacherRosterRow(mapped);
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

  async updateStudent(
    tenantId: string,
    id: string,
    dto: UpdateStudentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentProfile> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.student.findFirst({
        where: { tenantId, id, deletedAt: null },
        include: { guardians: { include: { guardian: true } } },
      });

      if (!existing) {
        throw new NotFoundException('Student not found');
      }

      await this.accessService.enforce(
        principal,
        'UPDATE',
        'Student',
        this.mapToProfile(existing, existing.guardians ?? []),
      );

      const updateData: Prisma.StudentUpdateInput = {};

      if (dto.nameBn !== undefined) updateData.nameBn = dto.nameBn;
      if (dto.nameEn !== undefined) updateData.nameEn = dto.nameEn;
      if (dto.nameAr !== undefined) updateData.nameAr = dto.nameAr;
      if (dto.dateOfBirth !== undefined) updateData.dateOfBirth = new Date(dto.dateOfBirth);
      if (dto.gender !== undefined) updateData.gender = dto.gender;
      if (dto.religion !== undefined) updateData.religion = dto.religion;
      if (dto.bloodGroup !== undefined) updateData.bloodGroup = dto.bloodGroup;
      if (
        dto.address !== undefined ||
        dto.fatherName !== undefined ||
        dto.motherName !== undefined
      ) {
        const existingAddress =
          existing.address &&
          typeof existing.address === 'object' &&
          !Array.isArray(existing.address)
            ? (existing.address as Record<string, unknown>)
            : {};
        const mergedAddress: Record<string, unknown> =
          dto.address === null
            ? {}
            : {
                ...existingAddress,
                ...(dto.address ?? {}),
              };
        if (dto.fatherName !== undefined) {
          if (dto.fatherName) {
            mergedAddress.fatherName = dto.fatherName;
          } else {
            delete mergedAddress.fatherName;
          }
        }
        if (dto.motherName !== undefined) {
          if (dto.motherName) {
            mergedAddress.motherName = dto.motherName;
          } else {
            delete mergedAddress.motherName;
          }
        }
        updateData.address =
          Object.keys(mergedAddress).length > 0
            ? (mergedAddress as Prisma.InputJsonValue)
            : Prisma.JsonNull;
      }
      if (dto.photoUrl !== undefined) updateData.photoUrl = dto.photoUrl;
      if (dto.previousInstitution !== undefined)
        updateData.previousInstitution = dto.previousInstitution;
      if (dto.status !== undefined) updateData.status = dto.status;
      if (dto.currentLevelId !== undefined) {
        if (dto.currentLevelId) {
          const level = await tx.level.findFirst({
            where: { tenantId, id: dto.currentLevelId, deletedAt: null },
            select: { id: true },
          });
          if (!level) {
            throw new BadRequestException(
              'Selected class/level does not exist for this institution',
            );
          }
        }
        updateData.currentLevelId = dto.currentLevelId;
      }
      if (dto.currentSectionId !== undefined) {
        if (dto.currentSectionId) {
          const section = await tx.section.findFirst({
            where: { tenantId, id: dto.currentSectionId, deletedAt: null },
            select: { id: true, levelId: true },
          });
          if (!section) {
            throw new BadRequestException('Selected section does not exist for this institution');
          }
          const targetLevelId =
            dto.currentLevelId !== undefined ? dto.currentLevelId : existing.currentLevelId;
          if (targetLevelId && section.levelId !== targetLevelId) {
            throw new BadRequestException(
              'Selected section does not belong to the selected class/level',
            );
          }
        }
        updateData.currentSectionId = dto.currentSectionId;
      }
      if (dto.currentRollNumber !== undefined) {
        updateData.currentRollNumber = dto.currentRollNumber;
      }
      if (dto.categoryId !== undefined) {
        updateData.category = dto.categoryId
          ? { connect: { tenantId_id: { tenantId, id: dto.categoryId } } }
          : { disconnect: true };
      }
      if (dto.userId !== undefined) {
        updateData.user = dto.userId
          ? { connect: { tenantId_id: { tenantId, id: dto.userId } } }
          : { disconnect: true };
      }

      if (dto.birthRegNo) {
        updateData.birthRegNo = this.fieldEncryption.encryptField(dto.birthRegNo);
        updateData.birthRegNoBidx = this.fieldEncryption.blindIndex(dto.birthRegNo, 'birth_reg_no');
      }

      // Update primary guardian mobile phone if provided
      let guardianPhoneUpdated = false;
      if (dto.guardianPhone && dto.guardianPhone.trim()) {
        const normalizedPhone = normalizePhoneNumber(dto.guardianPhone.trim());
        const encryptedPhone = this.fieldEncryption.encryptField(normalizedPhone);
        const phoneBidx = this.fieldEncryption.blindIndex(normalizedPhone, 'phone');

        const primaryLink =
          existing.guardians?.find((g) => g.isPrimary && g.deletedAt === null) ??
          existing.guardians?.find((g) => g.deletedAt === null);

        if (primaryLink) {
          await tx.guardian.update({
            where: { tenantId_id: { tenantId, id: primaryLink.guardianId } },
            data: {
              phone: encryptedPhone,
              phoneBidx,
            },
          });
        } else {
          const createdGuardian = await tx.guardian.create({
            data: {
              tenantId,
              nameEn: dto.fatherName?.trim() || `Guardian of ${dto.nameEn || existing.nameEn}`,
              nameBn: dto.fatherName?.trim() || null,
              relationshipType: 'FATHER',
              phone: encryptedPhone,
              phoneBidx,
            },
          });
          await tx.studentGuardian.create({
            data: {
              tenantId,
              studentId: id,
              guardianId: createdGuardian.id,
              relationship: 'FATHER',
              isPrimary: true,
              isEmergencyContact: true,
            },
          });
        }
        guardianPhoneUpdated = true;
      }

      const updated = await tx.student.update({
        where: { tenantId_id: { tenantId, id } },
        data: updateData,
        include: {
          guardians: {
            where: { deletedAt: null },
            include: { guardian: true },
          },
        },
      });

      // Keep active enrollment record in sync if placement fields were updated
      if (
        (dto.currentLevelId !== undefined ||
          dto.currentSectionId !== undefined ||
          dto.currentRollNumber !== undefined) &&
        updated.currentLevelId &&
        updated.currentSectionId &&
        updated.currentRollNumber
      ) {
        const activeEnrollment = await tx.studentEnrollment.findFirst({
          where: { tenantId, studentId: id, status: 'ACTIVE' },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (activeEnrollment) {
          await tx.studentEnrollment.update({
            where: { tenantId_id: { tenantId, id: activeEnrollment.id } },
            data: {
              levelId: updated.currentLevelId,
              sectionId: updated.currentSectionId,
              rollNumber: updated.currentRollNumber,
            },
          });
        }
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'STUDENT_UPDATED',
        entityType: 'Student',
        entityId: id,
        oldValues: {
          nameEn: existing.nameEn,
          nameBn: existing.nameBn,
          status: existing.status,
          currentLevelId: existing.currentLevelId,
          currentSectionId: existing.currentSectionId,
          currentRollNumber: existing.currentRollNumber,
        },
        newValues: {
          nameEn: updated.nameEn,
          nameBn: updated.nameBn,
          status: updated.status,
          currentLevelId: updated.currentLevelId,
          currentSectionId: updated.currentSectionId,
          currentRollNumber: updated.currentRollNumber,
          birthRegNoUpdated: Boolean(dto.birthRegNo),
          guardianPhoneUpdated,
        },
      });

      return this.mapToProfile(updated, updated.guardians ?? [], {
        unmaskPii: this.canViewUnmaskedStudentPii(principal),
      });
    });
  }

  async deleteStudent(
    tenantId: string,
    id: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ message: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.student.findFirst({
        where: { tenantId, id, deletedAt: null },
      });

      if (!existing) {
        throw new NotFoundException('Student not found');
      }

      await this.accessService.enforce(principal, 'DELETE', 'Student', this.mapToProfile(existing));

      await tx.student.update({
        where: { tenantId_id: { tenantId, id } },
        data: { deletedAt: new Date(), status: 'DROPPED' },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'STUDENT_DELETED',
        entityType: 'Student',
        entityId: id,
        oldValues: { status: existing.status },
        newValues: { deletedAt: true, status: 'DROPPED' },
      });

      return { message: 'Student soft-deleted successfully' };
    });
  }

  /**
   * Enrolls or promotes student to a new academic year.
   * Appends to student_enrollments history without overwriting previous years.
   */
  async enrollStudent(
    tenantId: string,
    studentId: string,
    dto: EnrollStudentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentEnrollmentRecord> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { tenantId, id: studentId, deletedAt: null },
      });

      if (!student) {
        throw new NotFoundException('Student not found');
      }

      await this.accessService.enforce(principal, 'UPDATE', 'Student', this.mapToProfile(student));

      // 1. Verify section and academic year exist
      const [year, section] = await Promise.all([
        tx.academicYear.findFirst({ where: { tenantId, id: dto.academicYearId, deletedAt: null } }),
        tx.section.findFirst({ where: { tenantId, id: dto.sectionId, deletedAt: null } }),
      ]);

      if (!year) throw new NotFoundException('Academic year not found');
      if (!section) throw new NotFoundException('Section not found');

      // 2. Mark previous active enrollment as completed or promoted
      await tx.studentEnrollment.updateMany({
        where: { tenantId, studentId, status: 'ACTIVE' },
        data: { status: 'COMPLETED', sessionEnd: new Date() },
      });

      // 3. Create new historical enrollment record (Rule: row per year, never overwritten)
      const enrollment = await tx.studentEnrollment.upsert({
        where: {
          tenantId_studentId_academicYearId: {
            tenantId,
            studentId,
            academicYearId: dto.academicYearId,
          },
        },
        update: {
          levelId: dto.levelId,
          sectionId: dto.sectionId,
          rollNumber: dto.rollNumber,
          status: dto.status,
          sessionStart: dto.sessionStart ? new Date(dto.sessionStart) : new Date(),
          sessionEnd: dto.sessionEnd ? new Date(dto.sessionEnd) : null,
          deletedAt: null,
        },
        create: {
          tenantId,
          studentId,
          academicYearId: dto.academicYearId,
          levelId: dto.levelId,
          sectionId: dto.sectionId,
          rollNumber: dto.rollNumber,
          status: dto.status,
          sessionStart: dto.sessionStart ? new Date(dto.sessionStart) : new Date(),
          sessionEnd: dto.sessionEnd ? new Date(dto.sessionEnd) : null,
        },
      });

      // 4. Update cached active pointers on student model
      await tx.student.update({
        where: { tenantId_id: { tenantId, id: studentId } },
        data: {
          currentAcademicYearId: dto.academicYearId,
          currentLevelId: dto.levelId,
          currentSectionId: dto.sectionId,
          currentRollNumber: dto.rollNumber,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'STUDENT_ENROLLED',
        entityType: 'StudentEnrollment',
        entityId: enrollment.id,
        oldValues: {
          academicYearId: student.currentAcademicYearId,
          sectionId: student.currentSectionId,
        },
        newValues: {
          academicYearId: dto.academicYearId,
          sectionId: dto.sectionId,
          rollNumber: dto.rollNumber,
        },
      });

      return {
        id: enrollment.id,
        tenantId: enrollment.tenantId,
        studentId: enrollment.studentId,
        academicYearId: enrollment.academicYearId,
        academicYearName: year.name,
        levelId: enrollment.levelId,
        sectionId: enrollment.sectionId,
        sectionName: section.name,
        rollNumber: enrollment.rollNumber,
        status: enrollment.status,
        sessionStart: enrollment.sessionStart?.toISOString().split('T')[0] ?? null,
        sessionEnd: enrollment.sessionEnd?.toISOString().split('T')[0] ?? null,
        createdAt: enrollment.createdAt.toISOString(),
      };
    });
  }

  async getEnrollmentHistory(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<StudentEnrollmentRecord[]> {
    const student = await this.getStudent(tenantId, studentId, principal);

    return this.tenantDb.run(tenantId, async (tx) => {
      const records = await tx.studentEnrollment.findMany({
        where: { tenantId, studentId: student.id, deletedAt: null },
        include: { academicYear: true, level: true, section: true },
        orderBy: { createdAt: 'asc' },
      });

      return records.map((e) => ({
        id: e.id,
        tenantId: e.tenantId,
        studentId: e.studentId,
        academicYearId: e.academicYearId,
        academicYearName: e.academicYear.name,
        levelId: e.levelId,
        levelName: e.level.name,
        sectionId: e.sectionId,
        sectionName: e.section.name,
        rollNumber: e.rollNumber,
        status: e.status,
        sessionStart: e.sessionStart?.toISOString().split('T')[0] ?? null,
        sessionEnd: e.sessionEnd?.toISOString().split('T')[0] ?? null,
        createdAt: e.createdAt.toISOString(),
      }));
    });
  }

  async revealStudentPii(
    tenantId: string,
    studentId: string,
    fieldName: string,
    principal: AuthenticatedPrincipal,
    reason?: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ fieldName: string; value: string }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Assert that the caller has pii.reveal permission
      const actorPermissions: string[] = [];
      const role = (principal.role ?? '').toUpperCase();
      if (
        role === 'SUPER_ADMIN' ||
        role === 'OWNER' ||
        role === 'PRINCIPAL' ||
        role === 'HEADMASTER' ||
        role === 'ADMIN'
      ) {
        actorPermissions.push('pii.reveal');
      } else {
        const hasDbPerm = await tx.userRole.count({
          where: {
            tenantId,
            userId: principal.userId,
            role: {
              rolePermissions: {
                some: {
                  permission: { code: 'pii.reveal' },
                },
              },
            },
          },
        });
        if (hasDbPerm > 0) actorPermissions.push('pii.reveal');
      }

      if (!actorPermissions.includes('pii.reveal')) {
        throw new ForbiddenException(
          'Explicit permission "pii.reveal" is required to reveal unmasked PII',
        );
      }

      // 2. Load student and check object-level access (IDOR / Scoped Access)
      const student = await tx.student.findFirst({
        where: { tenantId, id: studentId, deletedAt: null },
        include: {
          guardians: {
            where: { deletedAt: null },
            include: { guardian: true },
          },
        },
      });

      if (!student) {
        throw new NotFoundException('Student not found');
      }

      const profile = this.mapToProfile(student, student.guardians ?? []);
      await this.accessService.enforce(principal, 'READ', 'Student', profile);

      let ciphertext: string;
      let fieldType: 'birth_reg_no' | 'phone';
      if (fieldName === 'birthRegNo' || fieldName === 'birth_reg_no') {
        ciphertext = student.birthRegNo;
        fieldType = 'birth_reg_no';
      } else if (fieldName === 'phone' || fieldName === 'guardianPhone') {
        const primaryLink =
          student.guardians?.find((g) => g.isPrimary && g.guardian?.phone) ??
          student.guardians?.find((g) => g.guardian?.phone);
        if (!primaryLink?.guardian?.phone) {
          throw new NotFoundException('No guardian phone number found for this student');
        }
        ciphertext = primaryLink.guardian.phone;
        fieldType = 'phone';
      } else {
        throw new BadRequestException(
          `Field '${fieldName}' is not a supported encrypted PII field`,
        );
      }

      // Assert permission and write audit entry with zero plaintext
      const unmaskedValue = await this.piiRevealService.revealField(
        {
          tenantId,
          actorId: principal.userId,
          actorRoles: [principal.role],
          actorPermissions,
          resourceType: 'Student',
          resourceId: student.id,
          fieldName,
          ciphertext,
          fieldType,
          reason: reason ?? null,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
        },
        tx,
      );

      return { fieldName, value: unmaskedValue };
    });
  }

  // --- Public API Implementations ---

  async getStudentByUserId(tenantId: string, userId: string): Promise<StudentSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { tenantId, userId, deletedAt: null },
      });
      if (!student) return null;
      return {
        id: student.id,
        tenantId: student.tenantId,
        studentCode: student.studentCode,
        nameEn: student.nameEn,
        nameBn: student.nameBn,
        gender: student.gender,
        dateOfBirth: student.dateOfBirth.toISOString().split('T')[0]!,
        currentLevelId: student.currentLevelId,
        currentSectionId: student.currentSectionId,
        currentRollNumber: student.currentRollNumber,
        status: student.status,
      };
    });
  }

  async getStudentById(tenantId: string, studentId: string): Promise<StudentSummary | null> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { tenantId, id: studentId, deletedAt: null },
      });
      if (!student) return null;
      return {
        id: student.id,
        tenantId: student.tenantId,
        studentCode: student.studentCode,
        nameEn: student.nameEn,
        nameBn: student.nameBn,
        gender: student.gender,
        dateOfBirth: student.dateOfBirth.toISOString().split('T')[0]!,
        currentLevelId: student.currentLevelId,
        currentSectionId: student.currentSectionId,
        currentRollNumber: student.currentRollNumber,
        status: student.status,
      };
    });
  }

  async getLinkedGuardianIdsForStudent(tenantId: string, studentId: string): Promise<string[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const links = await tx.studentGuardian.findMany({
        where: { tenantId, studentId, deletedAt: null },
        select: { guardianId: true },
      });
      return links.map((l) => l.guardianId);
    });
  }

  async listStudentsBySection(
    tenantId: string,
    academicYearId: string,
    levelId: string,
    sectionId?: string,
  ): Promise<StudentSummary[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const whereClause: Prisma.StudentEnrollmentWhereInput = {
        tenantId,
        academicYearId,
        levelId,
        deletedAt: null,
      };
      if (sectionId) {
        whereClause.sectionId = sectionId;
      }

      const enrollments = await tx.studentEnrollment.findMany({
        where: whereClause,
        include: {
          student: true,
        },
        orderBy: {
          rollNumber: 'asc',
        },
      });

      return enrollments.map((e) => ({
        id: e.student.id,
        tenantId: e.student.tenantId,
        studentCode: e.student.studentCode,
        nameEn: e.student.nameEn,
        nameBn: e.student.nameBn,
        gender: e.student.gender,
        dateOfBirth: e.student.dateOfBirth.toISOString().split('T')[0]!,
        currentLevelId: e.levelId,
        currentSectionId: e.sectionId,
        currentRollNumber: e.rollNumber,
        status: e.student.status,
      }));
    });
  }

  async createEnrollment(
    tenantId: string,
    data: {
      studentId: string;
      academicYearId: string;
      levelId: string;
      sectionId: string;
      rollNumber: string;
    },
    principal?: AuthenticatedPrincipal,
  ): Promise<string> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.studentEnrollment.findUnique({
        where: {
          tenantId_studentId_academicYearId: {
            tenantId,
            studentId: data.studentId,
            academicYearId: data.academicYearId,
          },
        },
      });

      if (existing) {
        return existing.id;
      }

      const enrollment = await tx.studentEnrollment.create({
        data: {
          tenantId,
          studentId: data.studentId,
          academicYearId: data.academicYearId,
          levelId: data.levelId,
          sectionId: data.sectionId,
          rollNumber: data.rollNumber,
          status: 'ACTIVE',
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'StudentEnrollment',
          entityId: enrollment.id,
          action: 'CREATE',
          oldValues: null,
          newValues: { ...data },
        });
      }

      return enrollment.id;
    });
  }

  async updateStudentPlacement(
    tenantId: string,
    studentId: string,
    data: {
      currentAcademicYearId?: string;
      currentLevelId?: string;
      currentSectionId?: string;
      currentRollNumber?: string;
      status?: StudentStatus;
    },
    principal?: AuthenticatedPrincipal,
  ): Promise<void> {
    return this.tenantDb.run(tenantId, async (tx) => {
      await tx.student.update({
        where: {
          tenantId_id: {
            tenantId,
            id: studentId,
          },
        },
        data: {
          ...(data.currentAcademicYearId !== undefined && {
            currentAcademicYearId: data.currentAcademicYearId,
          }),
          ...(data.currentLevelId !== undefined && { currentLevelId: data.currentLevelId }),
          ...(data.currentSectionId !== undefined && { currentSectionId: data.currentSectionId }),
          ...(data.currentRollNumber !== undefined && {
            currentRollNumber: data.currentRollNumber,
          }),
          ...(data.status !== undefined && { status: data.status }),
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'Student',
          entityId: studentId,
          action: 'UPDATE',
          oldValues: null,
          newValues: { updateType: 'PLACEMENT_UPDATE', ...data },
        });
      }
    });
  }

  async deleteEnrollment(
    tenantId: string,
    enrollmentId: string,
    principal?: AuthenticatedPrincipal,
  ): Promise<void> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const enrollment = await tx.studentEnrollment.findUnique({
        where: {
          tenantId_id: {
            tenantId,
            id: enrollmentId,
          },
        },
      });

      if (!enrollment) return;

      await tx.studentEnrollment.delete({
        where: {
          tenantId_id: {
            tenantId,
            id: enrollmentId,
          },
        },
      });

      if (principal) {
        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId ?? null,
          actorRole: principal.role ?? null,
          entityType: 'StudentEnrollment',
          entityId: enrollmentId,
          action: 'DELETE',
          oldValues: { studentId: enrollment.studentId },
          newValues: null,
        });
      }
    });
  }

  async hasDependentDataInYear(
    tenantId: string,
    studentId: string,
    academicYearId: string,
  ): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const invoiceCount = await tx.invoice.count({
        where: {
          tenantId,
          studentId,
          academicYearId,
          status: { notIn: ['CANCELLED', 'DRAFT'] },
        },
      });
      if (invoiceCount > 0) return true;

      const markCount = await tx.examMark.count({
        where: {
          tenantId,
          studentId,
          exam: {
            academicYearId,
          },
        },
      });
      if (markCount > 0) return true;

      const attendanceCount = await tx.studentAttendanceRecord.count({
        where: {
          tenantId,
          studentId,
          section: {
            academicYearId,
          },
        },
      });
      if (attendanceCount > 0) return true;

      return false;
    });
  }
}
