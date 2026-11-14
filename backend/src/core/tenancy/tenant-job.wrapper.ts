import type { Prisma } from '@prisma/client';
import { type TenantDbService, UUID_REGEX } from '../database/tenant-db.service.js';
import { appLogger } from '../logging/pino.logger.js';

export class DeadLetterJobError extends Error {
  public readonly isDeadLetter = true;

  constructor(message: string) {
    super(message);
    this.name = 'DeadLetterJobError';
  }
}

export interface BackgroundJob<TData = Record<string, unknown>> {
  id?: string;
  name: string;
  data: TData;
}

/**
 * Wraps background queue workers (e.g. BullMQ) to ensure tenant context is strictly enforced.
 * Any job without a valid tenant_id immediately fails to the dead-letter queue.
 */
export async function executeTenantJob<TResult, TData extends Record<string, unknown>>(
  tenantDb: TenantDbService,
  job: BackgroundJob<TData>,
  handler: (tx: Prisma.TransactionClient, data: TData) => Promise<TResult>,
): Promise<TResult> {
  const rawTenantId = job.data?.['tenantId'] ?? job.data?.['tenant_id'];

  if (!rawTenantId || typeof rawTenantId !== 'string' || !UUID_REGEX.test(rawTenantId)) {
    const errorMsg =
      `FATAL QUEUE SECURITY ERROR: Job '${job.name}' (ID: ${job.id ?? 'unknown'}) ` +
      `missing or invalid tenant_id. Routing immediately to Dead-Letter Queue.`;
    appLogger.error({ jobId: job.id, jobName: job.name, jobData: job.data }, errorMsg);
    throw new DeadLetterJobError(errorMsg);
  }

  return tenantDb.run(
    {
      tenantId: rawTenantId,
      requestId: job.id,
    },
    async (tx) => {
      return handler(tx, job.data);
    },
  );
}
