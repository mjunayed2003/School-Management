import { Inject, Injectable } from '@nestjs/common';
import pg from 'pg';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { RedisService } from '../security/redis.service.js';

@Injectable()
export class HealthService {
  private pgPool: pg.Pool | null = null;

  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(RedisService) private readonly redisService: RedisService,
  ) {}

  private getPgPool(): pg.Pool {
    if (!this.pgPool) {
      const connStr = this.config.get('databaseUrl').unwrap();
      this.pgPool = new pg.Pool({
        connectionString: connStr,
        max: 2,
        connectionTimeoutMillis: 3000,
      });
      this.pgPool.on('error', (err) => {
        appLogger.error({ err: err.message }, 'Health check PostgreSQL pool error');
      });
    }
    return this.pgPool;
  }

  getLiveness(): { status: 'ok' } {
    return { status: 'ok' };
  }

  async getReadiness(): Promise<{ isReady: boolean; status: 'ok' | 'degraded' }> {
    let dbOk = false;
    let redisOk = false;

    // 1. Probe Database (SELECT 1)
    try {
      const pool = this.getPgPool();
      const client = await pool.connect();
      try {
        await client.query('SELECT 1');
        dbOk = true;
      } finally {
        client.release();
      }
    } catch (err) {
      appLogger.error(
        { err: err instanceof Error ? err.message : String(err) },
        'Database readiness check failed',
      );
      dbOk = false;
    }

    // 2. Probe Redis (PING)
    try {
      redisOk = await this.redisService.isHealthy();
    } catch (err) {
      appLogger.error(
        { err: err instanceof Error ? err.message : String(err) },
        'Redis readiness check failed',
      );
      redisOk = false;
    }

    const isReady = dbOk && redisOk;
    return {
      isReady,
      status: isReady ? 'ok' : 'degraded',
    };
  }
}
