import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

@Injectable()
export class ReceiptCounterService {
  /**
   * Generates a gap-free sequential receipt number within the current database transaction.
   * Leverages PostgreSQL row-level locking on the tenant's receipt_counters record.
   */
  async generateNextReceiptNumber(
    tx: Prisma.TransactionClient,
    tenantId: string,
    year: number = new Date().getFullYear(),
    prefix = 'REC',
  ): Promise<string> {
    // 1. Ensure counter row exists for tenant and year
    let counter = await tx.receiptCounter.findUnique({
      where: {
        tenantId_year_prefix: {
          tenantId,
          year,
          prefix,
        },
      },
    });

    if (!counter) {
      // Create initial counter if not present
      counter = await tx.receiptCounter.upsert({
        where: {
          tenantId_year_prefix: {
            tenantId,
            year,
            prefix,
          },
        },
        create: {
          tenantId,
          year,
          prefix,
          lastNumber: 0n,
        },
        update: {},
      });
    }

    // 2. Atomically increment with an exclusive row lock
    const updated = await tx.receiptCounter.update({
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
    const padded = String(sequenceNumber).padStart(6, '0');
    return `${prefix}-${year}-${padded}`;
  }
}
