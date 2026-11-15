import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../audit/audit.service.js';
import { TenantDbService } from '../../database/tenant-db.service.js';
import { FieldEncryptionService } from './field-encryption.service.js';
import type { PiiRevealRequest } from './field-encryption.types.js';

@Injectable()
export class PiiRevealService {
  constructor(
    @Inject(FieldEncryptionService)
    private readonly encryptionService: FieldEncryptionService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Authorizes and decrypts a sensitive PII field.
   * Requires explicit 'pii.reveal' permission or SUPER_ADMIN role.
   * Writes an immutable audit entry recording the reveal event without logging plaintext.
   */
  async revealField(request: PiiRevealRequest, tx?: Prisma.TransactionClient): Promise<string> {
    const permissions = request.actorPermissions ?? [];
    const roles = request.actorRoles ?? [];

    const isAuthorized = permissions.includes('pii.reveal') || roles.includes('SUPER_ADMIN');

    if (!isAuthorized) {
      throw new ForbiddenException(
        'Access denied: explicit permission "pii.reveal" is required to view unmasked sensitive personal information',
      );
    }

    // Decrypt the field
    const plaintext = this.encryptionService.decryptField(request.ciphertext);

    // Audit the reveal operation strictly WITHOUT plaintext in payload
    const auditPayload = {
      tenantId: request.tenantId,
      userId: request.actorId,
      actorRole: roles[0] ?? 'UNKNOWN',
      action: 'PII_REVEALED',
      entityType: request.resourceType,
      entityId: request.resourceId,
      oldValues: null,
      newValues: {
        fieldName: request.fieldName,
        fieldType: request.fieldType ?? 'generic',
        revealed: true,
        reason: request.reason ?? 'Direct PII reveal request',
      },
      ipAddress: request.ipAddress ?? null,
      userAgent: request.userAgent ?? null,
      metadata: {
        reason: request.reason ?? 'Direct PII reveal request',
        fieldName: request.fieldName,
      },
    };

    if (tx) {
      await this.auditService.record(tx, auditPayload);
    } else {
      await this.tenantDb.runWithTenant(request.tenantId, async (innerTx) => {
        await this.auditService.record(innerTx, auditPayload);
      });
    }

    return plaintext;
  }
}
