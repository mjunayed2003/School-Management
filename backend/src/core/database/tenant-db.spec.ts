import type { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '../config/config.service.js';
import { TenantDbService } from './tenant-db.service.js';

describe('TenantDbService Unit Tests', () => {
  const mockConfig = {
    get: vi.fn((key: string) => {
      if (key === 'databaseUrl') {
        return { unwrap: () => 'postgresql://test_user:pass@127.0.0.1:5432/test_db' };
      }
      if (key === 'nodeEnv') return 'test';
      return null;
    }),
  } as unknown as ConfigService;

  it('rejects invalid or empty tenantId', async () => {
    const service = new TenantDbService(mockConfig);

    await expect(service.runWithTenant('', async () => ({}))).rejects.toThrowError(
      /tenantId must be a valid UUID/,
    );
  });

  it('executes set_config as first statement in transaction for runWithTenant', async () => {
    const service = new TenantDbService(mockConfig);

    const executedStatements: string[] = [];
    const mockTx = {
      $executeRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: readonly unknown[]) => {
        executedStatements.push(`set_config:${String(values[0])}`);
        return 1;
      }),
    } as unknown as Prisma.TransactionClient;

    // Inject mock transaction runner
    vi.spyOn(
      service as unknown as { prisma: { $transaction: unknown } },
      'prisma',
      'get',
    ).mockReturnValue({
      $transaction: async (callback: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return callback(mockTx);
      },
    } as unknown as { $transaction: unknown });

    const targetTenantId = 'e82b7931-50e5-4d7a-a634-8c8a7719be42';
    const result = await service.runWithTenant(targetTenantId, async (tx) => {
      expect(tx).toBe(mockTx);
      return { success: true };
    });

    expect(result).toEqual({ success: true });
    expect(executedStatements).toEqual([`set_config:${targetTenantId}`]);
  });

  it('executes set_config with empty string for runPlatform platform operations', async () => {
    const service = new TenantDbService(mockConfig);

    const executedStatements: string[] = [];
    const mockTx = {
      $executeRaw: vi.fn(async (_strings: TemplateStringsArray, ...values: readonly unknown[]) => {
        executedStatements.push(`set_config:${String(values[0])}`);
        return 1;
      }),
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(
      service as unknown as { prisma: { $transaction: unknown } },
      'prisma',
      'get',
    ).mockReturnValue({
      $transaction: async (callback: (tx: Prisma.TransactionClient) => Promise<unknown>) => {
        return callback(mockTx);
      },
    } as unknown as { $transaction: unknown });

    const result = await service.runPlatform(
      { reason: 'System verification', actorId: 'system-actor-id' },
      async (tx: Prisma.TransactionClient) => {
        expect(tx).toBe(mockTx);
        return { platformCheck: 'ok' };
      },
    );

    expect(result).toEqual({ platformCheck: 'ok' });
    expect(executedStatements).toEqual(['set_config:']);
  });

  it('passes hosted-DB resilient maxWait and timeout options to $transaction', async () => {
    const service = new TenantDbService(mockConfig);
    const receivedOptions: Array<{ maxWait?: number; timeout?: number }> = [];

    const mockTx = {
      $executeRaw: vi.fn(async () => 1),
    } as unknown as Prisma.TransactionClient;

    vi.spyOn(
      service as unknown as { prisma: { $transaction: unknown } },
      'prisma',
      'get',
    ).mockReturnValue({
      $transaction: async (
        callback: (tx: Prisma.TransactionClient) => Promise<unknown>,
        options?: { maxWait?: number; timeout?: number },
      ) => {
        receivedOptions.push(options ?? {});
        return callback(mockTx);
      },
    } as unknown as { $transaction: unknown });

    await service.runWithTenant('e82b7931-50e5-4d7a-a634-8c8a7719be42', async () => 'ok');
    await service.runPlatform({ reason: 'Test', actorId: 'actor-1' }, async () => 'ok');

    expect(receivedOptions).toHaveLength(2);
    expect(receivedOptions[0]?.maxWait).toBeGreaterThanOrEqual(15000);
    expect(receivedOptions[0]?.timeout).toBeGreaterThanOrEqual(20000);
    expect(receivedOptions[1]?.maxWait).toBeGreaterThanOrEqual(15000);
    expect(receivedOptions[1]?.timeout).toBeGreaterThanOrEqual(20000);
  });
});
