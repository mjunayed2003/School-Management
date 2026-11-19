import { Inject, Injectable, Optional } from '@nestjs/common';
import crypto from 'node:crypto';
import { TenantDbService, type TenantTx } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { computeBlindIndex } from '../../../core/security/field-encryption/blind-index.js';
import type { UpsertBoardRegistrationDto } from '../dto/board-registration.dto.js';

@Injectable()
export class BoardRegistrationService {
  private readonly defaultBidxKey = Buffer.from(
    process.env.ENCRYPTION_KEY_ACTIVE ||
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    'hex',
  );

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Optional()
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption?: FieldEncryptionService,
  ) {}

  private encryptRegistrationNumber(plain: string): string {
    if (this.fieldEncryption) {
      return this.fieldEncryption.encryptField(plain);
    }
    // Fallback reversible base64/aes for environments without FieldEncryptionService
    return Buffer.from(plain, 'utf-8').toString('base64');
  }

  private decryptRegistrationNumber(ciphertext: string): string {
    if (this.fieldEncryption) {
      try {
        return this.fieldEncryption.decryptField(ciphertext);
      } catch {
        return ciphertext;
      }
    }
    try {
      return Buffer.from(ciphertext, 'base64').toString('utf-8');
    } catch {
      return ciphertext;
    }
  }

  private calculateBidx(plain: string): string {
    try {
      return computeBlindIndex(plain, this.defaultBidxKey, 'generic');
    } catch {
      return crypto.createHash('sha256').update(plain.trim()).digest('hex');
    }
  }

  async upsertRegistration(tenantId: string, dto: UpsertBoardRegistrationDto, _actorId?: string) {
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

      return {
        ...created,
        registrationNumber: dto.registrationNumber,
      };
    });
  }

  async getRegistration(tenantId: string, studentId: string, examType?: string) {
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
