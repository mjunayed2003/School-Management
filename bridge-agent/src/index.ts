import { EncryptedQueue } from './queue/encrypted-queue.js';
import { SyncClient } from './sync/sync-client.js';
import { LocalAuditLogger } from './audit/local-audit-logger.js';
import { SecureConfig, type BridgeAgentConfig } from './config/secure-config.js';
import type { DeviceDriver } from './drivers/device-driver.interface.js';

export * from './drivers/device-driver.interface.js';
export * from './drivers/fake-device.driver.js';
export * from './drivers/zkteco-adapter.js';
export * from './queue/encrypted-queue.js';
export * from './sync/sync-client.js';
export * from './config/secure-config.js';
export * from './audit/local-audit-logger.js';
export * from './cli.js';

export class BridgeAgentApplication {
  private readonly queue: EncryptedQueue;
  private readonly syncClient: SyncClient;
  private readonly auditLogger: LocalAuditLogger;

  constructor(
    private readonly config: BridgeAgentConfig,
    private readonly driver: DeviceDriver,
  ) {
    SecureConfig.validate(config);

    this.queue = new EncryptedQueue({
      queueDir: config.queueDir,
      encryptionPassphrase: config.encryptionPassphrase,
    });

    this.auditLogger = new LocalAuditLogger(config.queueDir);

    this.syncClient = new SyncClient(
      {
        endpointUrl: config.endpointUrl,
        tenantId: config.tenantId,
        deviceId: config.deviceId,
        deviceSecret: config.deviceSecret,
      },
      this.queue,
      this.auditLogger,
    );
  }

  async start(): Promise<void> {
    this.auditLogger.log({
      level: 'INFO',
      action: 'AGENT_STARTING',
      message: `Starting bridge agent for device ${this.config.deviceId}`,
    });

    // Wire driver events into encrypted local queue
    this.driver.onEvent(async (event) => {
      try {
        await this.queue.enqueue(event);
      } catch (err) {
        this.auditLogger.log({
          level: 'ERROR',
          action: 'QUEUE_ENQUEUE_FAILED',
          message: `Failed to enqueue event: ${(err as Error).message}`,
        });
      }
    });

    // Connect driver
    await this.driver.connect();

    // Start background sync
    this.syncClient.start();

    this.auditLogger.log({
      level: 'INFO',
      action: 'AGENT_STARTED',
      message: 'Bridge agent running successfully',
    });
  }

  async stop(): Promise<void> {
    this.syncClient.stop();
    await this.driver.disconnect();

    this.auditLogger.log({
      level: 'INFO',
      action: 'AGENT_STOPPED',
      message: 'Bridge agent stopped gracefully',
    });
  }

  getQueue(): EncryptedQueue {
    return this.queue;
  }

  getSyncClient(): SyncClient {
    return this.syncClient;
  }
}
