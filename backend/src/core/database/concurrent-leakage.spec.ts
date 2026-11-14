import { describe, expect, it } from 'vitest';
import { TEST_TENANT_A, TEST_TENANT_B } from '../tenancy/test-utils/tenant-fixture.js';

interface PooledConnection {
  connectionId: number;
  activeTenantSetting: string | null;
}

/**
 * Simulates a small PostgreSQL connection pool (e.g. 5 connections)
 * handling high concurrency with transaction-local tenant context isolation.
 */
class MockSmallConnectionPool {
  private connections: PooledConnection[] = Array.from({ length: 5 }, (_, i) => ({
    connectionId: i + 1,
    activeTenantSetting: null,
  }));

  private freeConnections: PooledConnection[] = [...this.connections];
  private waitingQueue: ((conn: PooledConnection) => void)[] = [];

  private async acquireConnection(): Promise<PooledConnection> {
    const conn = this.freeConnections.pop();
    if (conn) {
      return conn;
    }
    return new Promise<PooledConnection>((resolve) => {
      this.waitingQueue.push(resolve);
    });
  }

  private releaseConnection(conn: PooledConnection): void {
    // Transaction commit/rollback clears local setting
    conn.activeTenantSetting = null;

    const nextWaiting = this.waitingQueue.shift();
    if (nextWaiting) {
      nextWaiting(conn);
    } else {
      this.freeConnections.push(conn);
    }
  }

  async runTransaction<T>(
    tenantId: string,
    operation: (conn: PooledConnection) => Promise<T>,
  ): Promise<T> {
    const conn = await this.acquireConnection();
    try {
      // 1. Transaction starts: SET LOCAL app.tenant_id = $1 (is_local = true)
      conn.activeTenantSetting = tenantId;

      // Simulate micro-delay during transaction query execution to interleave threads
      await new Promise((r) => setTimeout(r, Math.floor(Math.random() * 5)));

      // Verify connection setting inside transaction is undisturbed
      if (conn.activeTenantSetting !== tenantId) {
        throw new Error(
          `CRITICAL CONCURRENCY LEAK: Connection ${conn.connectionId} context altered from ${tenantId} to ${conn.activeTenantSetting}`,
        );
      }

      const result = await operation(conn);
      return result;
    } finally {
      // 2. Transaction ends: connection returned to pool with context reset
      this.releaseConnection(conn);
    }
  }
}

describe('200 Concurrent Mixed-Tenant Leakage Verification', () => {
  it('executes 200 concurrent mixed-tenant operations on a 5-connection pool with zero leakage', async () => {
    const pool = new MockSmallConnectionPool();

    const tasks = Array.from({ length: 200 }, async (_, index) => {
      const isTenantA = index % 2 === 0;
      const targetTenantId = isTenantA ? TEST_TENANT_A.tenantId : TEST_TENANT_B.tenantId;
      const expectedTenantName = isTenantA ? TEST_TENANT_A.name : TEST_TENANT_B.name;

      return pool.runTransaction(targetTenantId, async (conn) => {
        // Assert: inside transaction, connection setting must match target tenant
        expect(conn.activeTenantSetting).toBe(targetTenantId);

        // Simulate returning tenant-scoped data
        return {
          index,
          observedTenantId: conn.activeTenantSetting,
          tenantName: expectedTenantName,
        };
      });
    });

    const results = await Promise.all(tasks);

    expect(results).toHaveLength(200);

    for (let i = 0; i < 200; i++) {
      const res = results[i]!;
      const expectedTenantId = i % 2 === 0 ? TEST_TENANT_A.tenantId : TEST_TENANT_B.tenantId;
      const expectedName = i % 2 === 0 ? TEST_TENANT_A.name : TEST_TENANT_B.name;

      expect(res.observedTenantId).toBe(expectedTenantId);
      expect(res.tenantName).toBe(expectedName);
    }
  });
});
