import * as fs from 'fs';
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

export interface MultiDeviceJsonEntry {
  deviceId: string;
  deviceSecret: string;
  driverType?: 'zkteco' | 'fake';
  ip?: string;
  port?: number;
  commKey?: number;
  inOutMode?: 'AUTO' | 'FIXED_IN' | 'FIXED_OUT';
  pollingIntervalMs?: number;
  timezoneOffsetMinutes?: number;
}

const MAX_DEVICES_PER_BRIDGE = 50;

function requireEnv(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function normalizeZktecoParams(params: {
  ip?: string;
  port?: number | string;
  commKey?: number | string;
  inOutMode?: string;
  pollingIntervalMs?: number | string;
  timezoneOffsetMinutes?: number | string;
}): NonNullable<BridgeCliRuntimeConfig['zkteco']> {
  const ip = params.ip?.trim();
  if (!ip) {
    throw new Error('Missing required ZKTeco IP address');
  }
  const port =
    typeof params.port === 'number'
      ? params.port
      : Number.parseInt(String(params.port ?? '4370').trim(), 10);
  const commKey =
    typeof params.commKey === 'number'
      ? params.commKey
      : Number.parseInt(String(params.commKey ?? '0').trim(), 10);
  const pollingIntervalMs =
    typeof params.pollingIntervalMs === 'number'
      ? params.pollingIntervalMs
      : Number.parseInt(String(params.pollingIntervalMs ?? '3000').trim(), 10);
  const timezoneOffsetMinutes =
    typeof params.timezoneOffsetMinutes === 'number'
      ? params.timezoneOffsetMinutes
      : Number.parseInt(String(params.timezoneOffsetMinutes ?? '360').trim(), 10);
  const rawInOutMode = String(params.inOutMode ?? 'AUTO')
    .trim()
    .toUpperCase();

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid ZKTECO_PORT: ${params.port}`);
  }
  if (!Number.isInteger(commKey) || commKey < 0) {
    throw new Error(`Invalid ZKTECO_COMM_KEY: ${params.commKey}`);
  }
  if (!Number.isInteger(pollingIntervalMs) || pollingIntervalMs < 500) {
    throw new Error(`Invalid POLLING_INTERVAL_MS (must be >= 500): ${params.pollingIntervalMs}`);
  }
  if (rawInOutMode !== 'AUTO' && rawInOutMode !== 'FIXED_IN' && rawInOutMode !== 'FIXED_OUT') {
    throw new Error(
      `Invalid ZKTECO_IN_OUT_MODE "${rawInOutMode}". Allowed values: AUTO, FIXED_IN, FIXED_OUT`,
    );
  }

  return {
    ip,
    port,
    commKey,
    inOutMode: rawInOutMode,
    pollingIntervalMs,
    timezoneOffsetMinutes: Number.isFinite(timezoneOffsetMinutes) ? timezoneOffsetMinutes : 360,
  };
}

/**
 * Parses and validates single-device bridge-agent runtime configuration from environment variables.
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
    return {
      agentConfig,
      driverType: 'zkteco',
      zkteco: normalizeZktecoParams({
        ip,
        port: env.ZKTECO_PORT,
        commKey: env.ZKTECO_COMM_KEY,
        inOutMode: env.ZKTECO_IN_OUT_MODE,
        pollingIntervalMs: env.POLLING_INTERVAL_MS,
        timezoneOffsetMinutes: env.DEVICE_TIMEZONE_OFFSET_MINUTES,
      }),
    };
  }

  return {
    agentConfig,
    driverType: 'fake',
  };
}

/**
 * Parses single-device OR multi-device (Raspberry Pi / Mini-PC hub) bridge configurations.
 * Supports:
 * - BRIDGE_CONFIG_FILE: path to JSON file containing `{ tenantId?, endpointUrl?, encryptionPassphrase?, queueDir?, devices: [...] }` or an array of device entries
 * - BRIDGE_DEVICES_JSON: JSON array of device entries sharing TENANT_ID, ENDPOINT_URL, ENCRYPTION_PASSPHRASE
 * - Fallback to single-device env vars (`buildBridgeCliConfig`)
 */
export function buildBridgeCliConfigs(env: NodeJS.ProcessEnv): BridgeCliRuntimeConfig[] {
  const configFilePath = env.BRIDGE_CONFIG_FILE?.trim();
  const devicesJsonRaw = env.BRIDGE_DEVICES_JSON?.trim();

  if (!configFilePath && !devicesJsonRaw) {
    return [buildBridgeCliConfig(env)];
  }

  let parsedRaw: unknown;
  if (configFilePath) {
    const resolvedPath = path.resolve(configFilePath);
    const fileContent = fs.readFileSync(resolvedPath, 'utf8');
    parsedRaw = JSON.parse(fileContent);
  } else {
    parsedRaw = JSON.parse(devicesJsonRaw!);
  }

  let tenantId = env.TENANT_ID?.trim();
  let endpointUrl = env.ENDPOINT_URL?.trim();
  let encryptionPassphrase = env.ENCRYPTION_PASSPHRASE?.trim();
  let baseQueueDir = env.QUEUE_DIR?.trim() || './queue-data';
  let entries: unknown[];

  if (Array.isArray(parsedRaw)) {
    entries = parsedRaw;
  } else if (parsedRaw && typeof parsedRaw === 'object') {
    const obj = parsedRaw as Record<string, unknown>;
    if (typeof obj.tenantId === 'string' && !tenantId) tenantId = obj.tenantId.trim();
    if (typeof obj.endpointUrl === 'string' && !endpointUrl) endpointUrl = obj.endpointUrl.trim();
    if (typeof obj.encryptionPassphrase === 'string' && !encryptionPassphrase) {
      encryptionPassphrase = obj.encryptionPassphrase.trim();
    }
    if (typeof obj.queueDir === 'string' && !env.QUEUE_DIR?.trim()) {
      baseQueueDir = obj.queueDir.trim();
    }
    if (!Array.isArray(obj.devices)) {
      throw new Error('Multi-device config object must contain a "devices" array');
    }
    entries = obj.devices;
  } else {
    throw new Error('Multi-device config must be a JSON array or config object');
  }

  if (!tenantId) throw new Error('Missing required TENANT_ID');
  if (!endpointUrl) throw new Error('Missing required ENDPOINT_URL');
  if (!encryptionPassphrase) throw new Error('Missing required ENCRYPTION_PASSPHRASE');
  if (entries.length === 0) {
    throw new Error('Multi-device configuration must contain at least one device');
  }
  if (entries.length > MAX_DEVICES_PER_BRIDGE) {
    throw new Error(
      `Multi-device configuration exceeds max limit (${MAX_DEVICES_PER_BRIDGE} devices per bridge)`,
    );
  }

  const seenDeviceIds = new Set<string>();
  const resolvedBaseQueue = path.resolve(baseQueueDir);

  return entries.map((rawItem, idx) => {
    if (!rawItem || typeof rawItem !== 'object') {
      throw new Error(`Invalid device entry at index ${idx}`);
    }
    const item = rawItem as MultiDeviceJsonEntry;
    const deviceId = typeof item.deviceId === 'string' ? item.deviceId.trim() : '';
    const deviceSecret = typeof item.deviceSecret === 'string' ? item.deviceSecret.trim() : '';

    if (seenDeviceIds.has(deviceId)) {
      throw new Error(`Duplicate deviceId "${deviceId}" in multi-device configuration`);
    }
    seenDeviceIds.add(deviceId);

    const agentConfig: BridgeAgentConfig = {
      tenantId,
      deviceId,
      deviceSecret,
      endpointUrl,
      encryptionPassphrase,
      queueDir: path.join(resolvedBaseQueue, deviceId),
    };
    SecureConfig.validate(agentConfig);

    const rawDriverType = (item.driverType || 'zkteco').toLowerCase();
    if (rawDriverType !== 'zkteco' && rawDriverType !== 'fake') {
      throw new Error(`Invalid driverType "${rawDriverType}" for device ${deviceId}`);
    }

    if (rawDriverType === 'fake') {
      return { agentConfig, driverType: 'fake' as const };
    }

    return {
      agentConfig,
      driverType: 'zkteco' as const,
      zkteco: normalizeZktecoParams({
        ip: item.ip,
        port: item.port ?? env.ZKTECO_PORT,
        commKey: item.commKey ?? env.ZKTECO_COMM_KEY,
        inOutMode: item.inOutMode ?? env.ZKTECO_IN_OUT_MODE,
        pollingIntervalMs: item.pollingIntervalMs ?? env.POLLING_INTERVAL_MS,
        timezoneOffsetMinutes: item.timezoneOffsetMinutes ?? env.DEVICE_TIMEZONE_OFFSET_MINUTES,
      }),
    };
  });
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
  const runtimeConfigs = buildBridgeCliConfigs(process.env);
  const runningApps: Array<{ deviceId: string; app: BridgeAgentApplication }> = [];

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    process.stdout.write(`[bridge-agent] Received ${signal}, shutting down gracefully...\n`);
    try {
      await Promise.allSettled(runningApps.map(({ app }) => app.stop()));
      process.exit(0);
    } catch (err) {
      process.stderr.write(`[bridge-agent] Shutdown error: ${(err as Error).message}\n`);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  let startedCount = 0;
  for (const runtimeConfig of runtimeConfigs) {
    const driver = createDriverFromCliConfig(runtimeConfig);
    const app = new BridgeAgentApplication(runtimeConfig.agentConfig, driver);
    try {
      await app.start();
      runningApps.push({ deviceId: runtimeConfig.agentConfig.deviceId, app });
      startedCount++;
      process.stdout.write(
        `[bridge-agent] Running (${runtimeConfig.driverType}) for device ${runtimeConfig.agentConfig.deviceId}\n`,
      );
    } catch (err) {
      process.stderr.write(
        `[bridge-agent] Failed to start device ${runtimeConfig.agentConfig.deviceId}: ${
          err instanceof Error ? err.message : String(err)
        }\n`,
      );
      if (runtimeConfigs.length === 1) {
        throw err;
      }
    }
  }

  if (startedCount === 0) {
    throw new Error('No bridge-agent devices started successfully');
  }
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
