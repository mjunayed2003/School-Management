import * as path from 'path';
import { pathToFileURL } from 'url';
import { BridgeAgentApplication } from './index.js';
import { FakeDeviceDriver } from './drivers/fake-device.driver.js';
import { ZKTecoDeviceAdapter } from './drivers/zkteco-adapter.js';
import { SecureConfig, type BridgeAgentConfig } from './config/secure-config.js';
import type { DeviceDriver } from './drivers/device-driver.interface.js';

export interface BridgeCliRuntimeConfig {
  agentConfig: BridgeAgentConfig;
  driverType: 'zkteco' | 'fake';
  zkteco?: {
    ip: string;
    port: number;
    commKey: number;
    inOutMode: 'AUTO' | 'FIXED_IN' | 'FIXED_OUT';
    pollingIntervalMs: number;
    timezoneOffsetMinutes: number;
  };
}

function requireEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * Parses and validates bridge-agent runtime configuration from environment variables.
 */
export function buildBridgeCliConfig(env: NodeJS.ProcessEnv): BridgeCliRuntimeConfig {
  const tenantId = requireEnv(env, 'TENANT_ID');
  const deviceId = requireEnv(env, 'DEVICE_ID');
  const deviceSecret = requireEnv(env, 'DEVICE_SECRET');
  const endpointUrl = requireEnv(env, 'ENDPOINT_URL');
  const encryptionPassphrase = requireEnv(env, 'ENCRYPTION_PASSPHRASE');
  const queueDir = path.resolve(env.QUEUE_DIR?.trim() || './queue-data');

  const agentConfig: BridgeAgentConfig = {
    tenantId,
    deviceId,
    deviceSecret,
    endpointUrl,
    encryptionPassphrase,
    queueDir,
  };

  SecureConfig.validate(agentConfig);

  const rawDriverType = (env.DRIVER_TYPE?.trim() || 'zkteco').toLowerCase();
  if (rawDriverType !== 'zkteco' && rawDriverType !== 'fake') {
    throw new Error(`Invalid DRIVER_TYPE "${rawDriverType}". Allowed values: zkteco, fake`);
  }

  if (rawDriverType === 'zkteco') {
    const ip = requireEnv(env, 'ZKTECO_IP');
    const port = Number.parseInt(env.ZKTECO_PORT?.trim() || '4370', 10);
    const commKey = Number.parseInt(env.ZKTECO_COMM_KEY?.trim() || '0', 10);
    const pollingIntervalMs = Number.parseInt(env.POLLING_INTERVAL_MS?.trim() || '3000', 10);
    const timezoneOffsetMinutes = Number.parseInt(
      env.DEVICE_TIMEZONE_OFFSET_MINUTES?.trim() || '360',
      10,
    );
    const rawInOutMode = (env.ZKTECO_IN_OUT_MODE?.trim() || 'AUTO').toUpperCase();

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error(`Invalid ZKTECO_PORT: ${env.ZKTECO_PORT}`);
    }
    if (!Number.isInteger(commKey) || commKey < 0) {
      throw new Error(`Invalid ZKTECO_COMM_KEY: ${env.ZKTECO_COMM_KEY}`);
    }
    if (!Number.isInteger(pollingIntervalMs) || pollingIntervalMs < 500) {
      throw new Error(`Invalid POLLING_INTERVAL_MS (must be >= 500): ${env.POLLING_INTERVAL_MS}`);
    }
    if (rawInOutMode !== 'AUTO' && rawInOutMode !== 'FIXED_IN' && rawInOutMode !== 'FIXED_OUT') {
      throw new Error(
        `Invalid ZKTECO_IN_OUT_MODE "${rawInOutMode}". Allowed values: AUTO, FIXED_IN, FIXED_OUT`,
      );
    }

    return {
      agentConfig,
      driverType: 'zkteco',
      zkteco: {
        ip,
        port,
        commKey,
        inOutMode: rawInOutMode,
        pollingIntervalMs,
        timezoneOffsetMinutes: Number.isFinite(timezoneOffsetMinutes) ? timezoneOffsetMinutes : 360,
      },
    };
  }

  return {
    agentConfig,
    driverType: 'fake',
  };
}

export function createDriverFromCliConfig(runtimeConfig: BridgeCliRuntimeConfig): DeviceDriver {
  if (runtimeConfig.driverType === 'fake') {
    return new FakeDeviceDriver(runtimeConfig.agentConfig.deviceId);
  }

  return new ZKTecoDeviceAdapter({
    deviceId: runtimeConfig.agentConfig.deviceId,
    ip: runtimeConfig.zkteco!.ip,
    port: runtimeConfig.zkteco!.port,
    commKey: runtimeConfig.zkteco!.commKey,
    inOutMode: runtimeConfig.zkteco!.inOutMode,
    pollingIntervalMs: runtimeConfig.zkteco!.pollingIntervalMs,
    timezoneOffsetMinutes: runtimeConfig.zkteco!.timezoneOffsetMinutes,
  });
}

async function runCli(): Promise<void> {
  const runtimeConfig = buildBridgeCliConfig(process.env);
  const driver = createDriverFromCliConfig(runtimeConfig);
  const app = new BridgeAgentApplication(runtimeConfig.agentConfig, driver);

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    process.stdout.write(`[bridge-agent] Received ${signal}, shutting down gracefully...\n`);
    try {
      await app.stop();
      process.exit(0);
    } catch (err) {
      process.stderr.write(`[bridge-agent] Shutdown error: ${(err as Error).message}\n`);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  await app.start();
  process.stdout.write(
    `[bridge-agent] Running (${runtimeConfig.driverType}) for device ${runtimeConfig.agentConfig.deviceId}\n`,
  );
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isDirectExecution) {
  void runCli().catch((err: unknown) => {
    process.stderr.write(
      `[bridge-agent] Fatal startup error: ${err instanceof Error ? err.message : String(err)}\n`,
    );
    process.exit(1);
  });
}
