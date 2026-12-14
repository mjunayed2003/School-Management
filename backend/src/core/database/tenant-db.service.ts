import { type OnModuleDestroy, type OnModuleInit, Inject, Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface TenantContext {
  tenantId: string;
  userId?: string | undefined;
  requestId?: string | undefined;
  branchIds?: string[] | undefined;
  activeBranchId?: string | undefined;
  isOrgWide?: boolean | undefined;
}

export interface PlatformContext {
  reason: string;
  actorId: string;
  requestId?: string | undefined;
}

export type TenantTx = Prisma.TransactionClient;

@Injectable()
export class TenantDbService implements OnModuleInit, OnModuleDestroy {
  // PrismaClient is kept strictly private inside core/database and never exposed
  private readonly prisma: PrismaClient;
  private readonly pool: Pool;

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    const runtimeUrl = this.config.get('databaseUrl').unwrap();
    const hasSsl = runtimeUrl.includes('sslmode=') || runtimeUrl.includes('ssl=true');
    const cleanUrl = runtimeUrl.replace(/[?&]sslmode=[^&]+/, '');
    this.pool = new Pool({
      connectionString: cleanUrl,
      ssl: hasSsl ? { rejectUnauthorized: false } : undefined,
      max: 20,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    });
    this.pool.on('error', (err) => {
      appLogger.warn(
        { context: 'TenantDb', err: err.message },
        'Unexpected idle PostgreSQL pool error',
      );
    });
    const adapter = new PrismaPg(this.pool);
    this.prisma = new PrismaClient({
      adapter,
      log: this.config.get('nodeEnv') === 'development' ? ['error', 'warn'] : ['error'],
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.prisma.$connect();
      appLogger.info({ context: 'TenantDb' }, 'Connected to PostgreSQL Database');
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      appLogger.warn({ context: 'TenantDb', err: message }, 'TenantDb lazy connection pending');
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
    await this.pool.end();
  }

  /**
   * Executes a database transaction scoped strictly to the given tenant context.
   *
   * Validates that tenantId is a valid UUID, then opens an interactive transaction
   * whose FIRST statement sets transaction-local PostgreSQL settings:
   *   - app.tenant_id
   *   - app.user_id
   *   - app.request_id
   * using parameterized values (never string concatenation).
   */
  async run<T>(
    contextOrTenantId: TenantContext | string,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    const ctx: TenantContext =
      typeof contextOrTenantId === 'string' ? { tenantId: contextOrTenantId } : contextOrTenantId;

    if (!ctx.tenantId || !UUID_REGEX.test(ctx.tenantId)) {
      throw new Error(`TenantDb: tenantId must be a valid UUID. Received: '${ctx.tenantId}'`);
    }

    const tenantIdParam = ctx.tenantId;
    const userIdParam = ctx.userId ?? '';
    const requestIdParam = ctx.requestId ?? '';

    // Multi-branch resolution:
    // If isOrgWide is explicitly specified, use it.
    // If not specified, default to true if branchIds/activeBranchId are omitted (for single-tenant backwards compatibility).
    const isOrgWide =
      ctx.isOrgWide !== undefined
        ? ctx.isOrgWide
        : ctx.branchIds === undefined && ctx.activeBranchId === undefined;
    const isOrgWideParam = isOrgWide ? 'true' : 'false';

    let branchIdsParam = '';
    if (ctx.branchIds && ctx.branchIds.length > 0) {
      branchIdsParam = ctx.branchIds.join(',');
    } else if (ctx.activeBranchId) {
      branchIdsParam = ctx.activeBranchId;
    }

    return this.prisma.$transaction(
      async (tx) => {
        // Enforce transaction-local tenant and branch context using parameterized query
        await tx.$executeRaw`
          SELECT
            set_config('app.tenant_id', ${tenantIdParam}, true),
            set_config('app.user_id', ${userIdParam}, true),
            set_config('app.request_id', ${requestIdParam}, true),
            set_config('app.branch_ids', ${branchIdsParam}, true),
            set_config('app.is_org_wide', ${isOrgWideParam}, true),
            set_config('app.is_platform', 'false', true);
        `;
        return operation(tx);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 15000,
        timeout: 20000,
      },
    );
  }

  /**
   * Alias for run(tenantId, fn) for convenient invocation.
   */
  async runWithTenant<T>(
    tenantId: string,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return this.run(tenantId, operation);
  }

  /**
   * Executes an explicitly named, audited platform-level database task.
   * Clears app.tenant_id so tenant-owned tables yield 0 rows under RLS.
   */
  async runPlatform<T>(
    context: PlatformContext,
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    if (!context.reason || !context.actorId) {
      throw new Error('TenantDb.runPlatform requires reason and actorId for auditing');
    }

    appLogger.warn(
      {
        platformAudit: {
          reason: context.reason,
          actorId: context.actorId,
          requestId: context.requestId,
        },
      },
      `[PLATFORM AUDIT] Executing cross-tenant task: "${context.reason}" by ${context.actorId}`,
    );

    const emptyTenant = '';
    const actorIdParam = context.actorId;
    const requestIdParam = context.requestId ?? '';

    return this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`
          SELECT
            set_config('app.tenant_id', ${emptyTenant}, true),
            set_config('app.user_id', ${actorIdParam}, true),
            set_config('app.request_id', ${requestIdParam}, true),
            set_config('app.branch_ids', ${emptyTenant}, true),
            set_config('app.is_org_wide', 'false', true),
            set_config('app.is_platform', 'true', true);
        `;
        return operation(tx);
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        maxWait: 15000,
        timeout: 20000,
      },
    );
  }
}
