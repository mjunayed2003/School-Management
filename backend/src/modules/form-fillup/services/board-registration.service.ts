import {
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  Optional,
} from '@nestjs/common';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { computeBlindIndex } from '../../../core/security/field-encryption/blind-index.js';
import type { UpsertBoardRegistrationDto } from '../dto/board-registration.dto.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';

const STAFF_READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'TEACHER',
  'STAFF',
  'EXAM_CONTROLLER',
]);

@Injectable()
export class BoardRegistrationService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Optional()
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption?: FieldEncryptionService,
    @Optional()
    @Inject('StudentsPublicService')
    private readonly studentsService?: StudentsPublicService,
  ) {}

  private encryptRegistrationNumber(plain: string): string {
    if (!this.fieldEncryption) {
      throw new InternalServerErrorException('Field encryption service is unavailable');
    }
    return this.fieldEncryption.encryptField(plain);
  }

  private decryptRegistrationNumber(ciphertext: string): string {
    if (!this.fieldEncryption) {
      throw new InternalServerErrorException('Field encryption service is unavailable');
    }
    return this.fieldEncryption.decryptField(ciphertext);
  }

  private calculateBidx(plain: string): string {
    const configuredKey = process.env.BLIND_INDEX_KEY || process.env.ENCRYPTION_KEY_ACTIVE;
    if (!configuredKey) {
      throw new InternalServerErrorException('Blind index key configuration is missing');
    }
    return computeBlindIndex(plain, Buffer.from(configuredKey, 'hex'), 'generic');
  }

  private async assertStudentReadAccess(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<void> {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'STUDENT') {
      if (this.studentsService && typeof this.studentsService.getStudentByUserId === 'function') {
        const profile = await this.studentsService.getStudentByUserId(tenantId, principal.userId);
        if (!profile || profile.id !== studentId) {
          throw new ForbiddenException('Students can only view their own board registration');
        }
      } else if (principal.userId !== studentId) {
        throw new ForbiddenException('Students can only view their own board registration');
      }
      return;
    }

    if (role === 'GUARDIAN') {
      if (
        this.studentsService &&
        typeof this.studentsService.getLinkedGuardianIdsForStudent === 'function'
      ) {
        const linked = await this.studentsService.getLinkedGuardianIdsForStudent(
          tenantId,
          studentId,
        );
        if (!linked.includes(principal.userId)) {
          throw new ForbiddenException(
            'Guardians can only view board registrations for their linked children',
          );
        }
        return;
      }
      throw new ForbiddenException('Guardian linkage verification unavailable');
    }

    if (!STAFF_READ_ROLES.has(role)) {
      throw new ForbiddenException('You do not have permission to access board registrations');
    }
  }

  async upsertRegistration(tenantId: string, dto: UpsertBoardRegistrationDto, actorId?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const encrypted = this.encryptRegistrationNumber(dto.registrationNumber);
      const bidx = this.calculateBidx(dto.registrationNumber);

      const existing = await tx.boardRegistration.findFirst({
        where: { tenantId, studentId: dto.studentId, examType: dto.examType },
      });

      if (existing) {
        const updated = await tx.boardRegistration.update({
          where: { tenantId_id: { tenantId, id: existing.id } },
          data: {
            boardName: dto.boardName,
            session: dto.session,
            registrationNumberEncrypted: encrypted,
            registrationNumberBidx: bidx,
            rollNumber: dto.rollNumber ?? null,
            centerCode: dto.centerCode ?? null,
            instituteCode: dto.instituteCode ?? null,
            candidateType: dto.candidateType ?? 'REGULAR',
          },
        });
        await tx.auditLog.create({
          data: {
            tenantId,
            userId: actorId ?? null,
            action: 'BOARD_REGISTRATION_UPDATED',
            entityType: 'BoardRegistration',
            entityId: updated.id,
            newValues: {
              studentId: dto.studentId,
              examType: dto.examType,
              boardName: dto.boardName,
              session: dto.session,
            },
          },
        });
        return {
          ...updated,
          registrationNumber: dto.registrationNumber,
        };
      }

      const created = await tx.boardRegistration.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          boardName: dto.boardName,
          examType: dto.examType,
          session: dto.session,
          registrationNumberEncrypted: encrypted,
          registrationNumberBidx: bidx,
          rollNumber: dto.rollNumber ?? null,
          centerCode: dto.centerCode ?? null,
          instituteCode: dto.instituteCode ?? null,
          candidateType: dto.candidateType ?? 'REGULAR',
        },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          userId: actorId ?? null,
          action: 'BOARD_REGISTRATION_CREATED',
          entityType: 'BoardRegistration',
          entityId: created.id,
          newValues: {
            studentId: dto.studentId,
            examType: dto.examType,
            boardName: dto.boardName,
            session: dto.session,
          },
        },
      });

      return {
        ...created,
        registrationNumber: dto.registrationNumber,
      };
    });
  }

  async getRegistration(
    tenantId: string,
    studentId: string,
    examType?: string,
    principal?: AuthenticatedPrincipal,
  ) {
    if (principal) {
      await this.assertStudentReadAccess(tenantId, studentId, principal);
    }
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const reg = await tx.boardRegistration.findFirst({
        where: {
          tenantId,
          studentId,
          ...(examType ? { examType } : {}),
        },
      });
      if (!reg) return null;

      return {
        ...reg,
        registrationNumber: this.decryptRegistrationNumber(reg.registrationNumberEncrypted),
      };
    });
  }

  async findByRegistrationNumber(tenantId: string, registrationNumber: string, examType?: string) {
    return this.tenantDb.run(tenantId, async (tx: TenantTx) => {
      const bidx = this.calculateBidx(registrationNumber);
      const reg = await tx.boardRegistration.findFirst({
        where: {
          tenantId,
          registrationNumberBidx: bidx,
          ...(examType ? { examType } : {}),
        },
      });
      if (!reg) return null;

      return {
        ...reg,
        registrationNumber: this.decryptRegistrationNumber(reg.registrationNumberEncrypted),
      };
    });
  }
}
