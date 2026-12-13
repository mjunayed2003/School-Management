import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import type { CreateSubjectCombinationDto } from '../dto/subject-combination.dto.js';
import type { SubmitStudentSubjectChoiceDto } from '../dto/student-subject-choice.dto.js';
import type { SubjectRuleItem } from '../form-fillup.types.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';

@Injectable()
export class SubjectCombinationsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
  ) {}

  async createCombination(
    tenantId: string,
    dto: CreateSubjectCombinationDto,
    principal?: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const existing = await tx.subjectCombination.findFirst({
        where: { tenantId, code: dto.code },
      });
      if (existing) {
        throw new ConflictException(`Subject combination code '${dto.code}' already exists`);
      }

      if (dto.minElectives > dto.maxElectives) {
        throw new BadRequestException('minElectives cannot exceed maxElectives');
      }

      const created = await tx.subjectCombination.create({
        data: {
          tenantId,
          code: dto.code,
          nameEn: dto.nameEn,
          nameBn: dto.nameBn,
          stream: dto.stream,
          academicYearId: dto.academicYearId ?? null,
          compulsorySubjects: dto.compulsorySubjects as unknown as Prisma.InputJsonValue,
          electiveSubjects: dto.electiveSubjects as unknown as Prisma.InputJsonValue,
          fourthSubjectOptions: dto.fourthSubjectOptions as unknown as Prisma.InputJsonValue,
          minElectives: dto.minElectives,
          maxElectives: dto.maxElectives,
          requiresFourthSubject: dto.requiresFourthSubject ?? true,
          isActive: true,
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: principal?.userId ?? null,
          actorRole: principal?.role ?? null,
          action: 'SUBJECT_COMBINATION_CREATED',
          entityType: 'SubjectCombination',
          entityId: created.id,
          newValues: { code: created.code, stream: created.stream },
        },
      });

      return created;
    });
  }

  async listCombinations(tenantId: string, stream?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.subjectCombination.findMany({
        where: {
          tenantId,
          isActive: true,
          ...(stream ? { stream } : {}),
        },
        orderBy: { code: 'asc' },
      });
    });
  }

  async getCombinationById(tenantId: string, id: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const combination = await tx.subjectCombination.findFirst({
        where: { tenantId, id },
      });
      if (!combination) {
        throw new NotFoundException(`Subject combination '${id}' not found`);
      }
      return combination;
    });
  }

  async validateAndSaveStudentChoice(
    tenantId: string,
    dto: SubmitStudentSubjectChoiceDto,
    principalOrActorId?: AuthenticatedPrincipal | string,
  ) {
    if (principalOrActorId && typeof principalOrActorId === 'object') {
      const principal = principalOrActorId;
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'STUDENT') {
        if (this.studentsService && typeof this.studentsService.getStudentByUserId === 'function') {
          const profile = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
          if (!profile || profile.id !== dto.studentId) {
            throw new ForbiddenException('Students can only submit subject choices for themselves');
          }
        } else if (principal.userId !== dto.studentId) {
          throw new ForbiddenException('Students can only submit subject choices for themselves');
        }
      } else if (role === 'GUARDIAN') {
        if (
          this.studentsService &&
          typeof this.studentsService.getLinkedGuardianIdsForStudent === 'function'
        ) {
          const linkedGuardians = await this.studentsService.getLinkedGuardianIdsForStudent(
            tenantId,
            dto.studentId,
          );
          if (!linkedGuardians.includes(principal.userId)) {
            throw new ForbiddenException(
              'Guardians can only submit subject choices for their linked children',
            );
          }
        }
      }
    }
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const combination = await tx.subjectCombination.findFirst({
        where: { tenantId, id: dto.combinationId, isActive: true },
      });
      if (!combination) {
        throw new NotFoundException(`Active subject combination '${dto.combinationId}' not found`);
      }

      const availableElectives =
        (combination.electiveSubjects as unknown as SubjectRuleItem[]) || [];
      const allowedElectiveCodes = new Set(availableElectives.map((s) => s.code));

      // Validate electives count
      const selectedCodes = dto.selectedElectiveCodes || [];
      const uniqueSelected = new Set(selectedCodes);
      if (uniqueSelected.size !== selectedCodes.length) {
        throw new BadRequestException('Duplicate elective subject codes are not allowed');
      }

      if (selectedCodes.length < combination.minElectives) {
        throw new BadRequestException(
          `Minimum ${combination.minElectives} elective subjects required, but got ${selectedCodes.length}`,
        );
      }
      if (selectedCodes.length > combination.maxElectives) {
        throw new BadRequestException(
          `Maximum ${combination.maxElectives} elective subjects allowed, but got ${selectedCodes.length}`,
        );
      }

      for (const code of selectedCodes) {
        if (!allowedElectiveCodes.has(code)) {
          throw new BadRequestException(
            `Subject code '${code}' is not a valid elective for this combination`,
          );
        }
      }

      // Validate 4th subject if required
      const availableFourth =
        (combination.fourthSubjectOptions as unknown as SubjectRuleItem[]) || [];
      const allowedFourthCodes = new Set(availableFourth.map((s) => s.code));

      if (combination.requiresFourthSubject) {
        if (!dto.fourthSubjectCode) {
          throw new BadRequestException(
            'A 4th (optional) subject is required for this combination',
          );
        }
        if (!allowedFourthCodes.has(dto.fourthSubjectCode)) {
          throw new BadRequestException(
            `Subject code '${dto.fourthSubjectCode}' is not a valid 4th subject for this combination`,
          );
        }
        if (uniqueSelected.has(dto.fourthSubjectCode)) {
          throw new BadRequestException(
            '4th subject cannot be the same as a chosen main elective subject',
          );
        }
      }

      // Upsert choice
      const existing = await tx.studentSubjectChoice.findFirst({
        where: { tenantId, studentId: dto.studentId, combinationId: dto.combinationId },
      });

      if (existing) {
        return tx.studentSubjectChoice.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            selectedElectives: selectedCodes as unknown as Prisma.InputJsonValue,
            fourthSubject: dto.fourthSubjectCode ?? null,
            isApproved: false,
            approvedById: null,
            approvedAt: null,
          },
        });
      }

      return tx.studentSubjectChoice.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          combinationId: dto.combinationId,
          selectedElectives: selectedCodes as unknown as Prisma.InputJsonValue,
          fourthSubject: dto.fourthSubjectCode ?? null,
          isApproved: false,
        },
      });
    });
  }

  async approveStudentChoice(tenantId: string, choiceId: string, approvedById: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const choice = await tx.studentSubjectChoice.findFirst({
        where: { tenantId, id: choiceId },
      });
      if (!choice) {
        throw new NotFoundException(`Student subject choice '${choiceId}' not found`);
      }

      const updated = await tx.studentSubjectChoice.update({
        where: { tenantId_id: { tenantId, id: choiceId } },
        data: {
          isApproved: true,
          approvedById,
          approvedAt: new Date(),
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId,
          userId: approvedById,
          action: 'SUBJECT_CHOICE_APPROVED',
          entityType: 'StudentSubjectChoice',
          entityId: choiceId,
          newValues: { studentId: choice.studentId, combinationId: choice.combinationId },
        },
      });

      return updated;
    });
  }

  async getStudentChoice(tenantId: string, studentId: string, combinationId?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      return tx.studentSubjectChoice.findFirst({
        where: {
          tenantId,
          studentId,
          ...(combinationId ? { combinationId } : {}),
        },
        include: {
          combination: true,
        },
      });
    });
  }
}
