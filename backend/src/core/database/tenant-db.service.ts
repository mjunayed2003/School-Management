import { type OnModuleDestroy, type OnModuleInit, Inject, Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';

@Injectable()
export class TenantDbService implements OnModuleInit, OnModuleDestroy {
  private prisma: PrismaClient;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    const runtimeUrl = this.config.get('databaseUrl').unwrap();
    this.prisma = new PrismaClient({
      datasources: {
        db: {
          url: runtimeUrl,
        },
      },
      log: this.config.get('nodeEnv') === 'development' ? ['error', 'warn'] : ['error'],
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.prisma.$connect();
      appLogger.info('TenantDb connected to database via runtime session pooler');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      appLogger.warn({ err: message }, 'TenantDb lazy connection pending');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }

  /**
   * Executes a database transaction scoped strictly to the given tenantId.
   *
   * Transaction-local setting 'app.tenant_id' is configured as the very first
   * statement of the transaction before any business query runs.
   * This guarantees that PostgreSQL Row-Level Security (RLS) policies
   * isolate all queries to this tenant alone, preventing tenant leakage.
   */
  async runWithTenant<T>(
    tenantId: string,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (!tenantId || typeof tenantId !== 'string') {
      throw new Error('TenantDb: tenantId must be a valid non-empty string');
    }

    return this.prisma.$transaction(
      async (tx) => {
        // Enforce transaction-local tenant context (is_local = true)
        await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true);`;
        return operation(tx);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 5000,
        timeout: 10000,
      },
    );
  }

  /**
   * Executes a platform-level system operation (e.g., tenant provisioning,
   * querying platform permissions) without setting a tenant_id.
   * RLS-enabled tenant tables will yield 0 rows under this context.
   */
  async runSystem<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(
      async (tx) => {
        // Explicitly clear tenant context for platform operations
        await tx.$executeRaw`SELECT set_config('app.tenant_id', ${''}, true);`;
        return operation(tx);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
      },
    );
  }
}
