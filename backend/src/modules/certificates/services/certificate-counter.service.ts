import { Injectable } from '@nestjs/common';
import type { Prisma, CertificateTypeCode } from '@prisma/client';

@Injectable()
export class CertificateCounterService {
  private static readonly TYPE_PREFIXES: Record<CertificateTypeCode, string> = {
    TRANSFER_CERTIFICATE: 'TC',
    TESTIMONIAL: 'TEST',
    CHARACTER_CERTIFICATE: 'CHAR',
    BONAFIDE: 'BON',
    STUDY_CERTIFICATE: 'STUDY',
  };

  /**
   * Generates a gap-free sequential certificate number within the current database transaction.
   * Leverages PostgreSQL row-level locking on the tenant's certificate_counters record.
   */
  async generateNextCertificateNumber(
    tx: Prisma.TransactionClient,
    tenantId: string,
    typeCode: CertificateTypeCode,
    year: number = new Date().getFullYear(),
  ): Promise<string> {
    const prefix = CertificateCounterService.TYPE_PREFIXES[typeCode] || 'CERT';

    // 0. Acquire transaction-level advisory lock to serialize concurrent counter generation per tenant and type
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${'cert_counter_' + tenantId + '_' + typeCode}))`;

    // 1. Ensure counter row exists for tenant and certificate type
    let counter = await tx.certificateCounter.findUnique({
      where: {
        tenantId_typeCode: {
          tenantId,
          typeCode,
        },
      },
    });

    if (!counter) {
      counter = await tx.certificateCounter.upsert({
        where: {
          tenantId_typeCode: {
            tenantId,
            typeCode,
          },
        },
        create: {
          tenantId,
          typeCode,
          prefix,
          lastNumber: 0n,
        },
        update: {},
      });
    }

    // 2. Atomically increment with an exclusive row lock
    const updated = await tx.certificateCounter.update({
      where: {
        tenantId_id: {
          tenantId,
          id: counter.id,
        },
      },
      data: {
        lastNumber: { increment: 1n },
      },
    });

    const sequenceNumber = updated.lastNumber;
    const formattedSeq = String(sequenceNumber).padStart(5, '0');
    return `${prefix}-${year}-${formattedSeq}`;
  }
}
