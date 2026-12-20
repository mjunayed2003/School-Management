import * as http from 'http';
import * as https from 'https';
import * as crypto from 'crypto';
import type { EncryptedQueue, EncryptedQueueItem } from '../queue/encrypted-queue.js';
import type { LocalAuditLogger } from '../audit/local-audit-logger.js';

export interface SyncClientConfig {
  endpointUrl: string; // e.g. https://api.smartcampus.edu.bd/api/v1/devices/events
  tenantId: string;
  deviceId: string;
  deviceSecret: string;
  batchSize?: number; // Default 100
  syncIntervalMs?: number; // Default 5000ms
}

export interface IngestResponse {
  totalReceived: number;
  processed: number;
  skippedDuplicates: number;
  anomaliesDetected: number;
  attendanceRecorded: number;
}

export class SyncClient {
  private readonly endpoint: URL;
  private readonly tenantId: string;
  private readonly deviceId: string;
  private readonly deviceSecret: string;
  private readonly batchSize: number;
  private readonly syncIntervalMs: number;
  private running = false;
  private backoffMs = 500;
  private syncTimer: NodeJS.Timeout | null = null;

  constructor(
    config: SyncClientConfig,
    private readonly queue: EncryptedQueue,
    private readonly auditLogger?: LocalAuditLogger,
  ) {
    this.endpoint = new URL(config.endpointUrl);
    this.tenantId = config.tenantId;
    this.deviceId = config.deviceId;
    this.deviceSecret = config.deviceSecret;
    this.batchSize = config.batchSize ?? 100;
    this.syncIntervalMs = config.syncIntervalMs ?? 5000;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.scheduleNextSync(100);
  }

  stop(): void {
    this.running = false;
    if (this.syncTimer) {
      clearTimeout(this.syncTimer);
      this.syncTimer = null;
    }
  }

  private scheduleNextSync(delayMs: number): void {
    if (!this.running) return;
    if (this.syncTimer) clearTimeout(this.syncTimer);
    this.syncTimer = setTimeout(async () => {
      await this.runSyncCycle();
    }, delayMs);
  }

  /**
   * One iteration of syncing items from queue to cloud.
   */
  async runSyncCycle(): Promise<void> {
    try {
      const items = await this.queue.peekBatch(this.batchSize);
      if (items.length === 0) {
        // Queue empty, reset backoff and wait regular interval
        this.backoffMs = 500;
        this.scheduleNextSync(this.syncIntervalMs);
        return;
      }

      await this.sendBatch(items);

      // On success, ack items from queue
      const ids = items.map((i) => i.id);
      await this.queue.ackBatch(ids);

      this.auditLogger?.log({
        level: 'INFO',
        action: 'BATCH_SYNC_SUCCESS',
        message: `Successfully synced batch of ${items.length} events to cloud`,
      });

      // Reset backoff on success
      this.backoffMs = 500;

      // Check if more items remain in queue immediately
      const remaining = await this.queue.size();
      if (remaining > 0) {
        this.scheduleNextSync(50);
      } else {
        this.scheduleNextSync(this.syncIntervalMs);
      }
    } catch (err) {
      // Exponential backoff with randomized jitter
      const jitter = Math.floor(Math.random() * 500);
      const nextDelay = Math.min(this.backoffMs * 2, 60000) + jitter;
      this.backoffMs = Math.min(this.backoffMs * 2, 60000);

      this.auditLogger?.log({
        level: 'WARN',
        action: 'BATCH_SYNC_FAILED',
        message: `Batch sync error: ${(err as Error).message}. Retrying in ${nextDelay}ms`,
      });

      this.scheduleNextSync(nextDelay);
    }
  }

  /**
   * Posts batch payload to cloud ingest endpoint with HMAC-SHA256 signature.
   */
  async sendBatch(items: EncryptedQueueItem[]): Promise<IngestResponse> {
    const payload = {
      events: items.map((item) => ({
        personId: item.event.personId,
        time: item.event.time.toISOString(),
        direction: item.event.direction,
        verifyMode: item.event.verifyMode,
        rawCardUid: item.event.rawCardUid,
      })),
    };

    const bodyString = JSON.stringify(payload);
    const bodyHash = crypto.createHash('sha256').update(bodyString).digest('hex');

    const timestamp = new Date().toISOString();
    const nonce = crypto.randomUUID();
    const method = 'POST';
    const path = this.endpoint.pathname;

    const canonicalString = `${method}\n${path}\n${timestamp}\n${nonce}\n${bodyHash}`;
    const signature = crypto
      .createHmac('sha256', this.deviceSecret)
      .update(canonicalString)
      .digest('hex');

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(bodyString).toString(),
      'x-tenant-id': this.tenantId,
      'x-device-id': this.deviceId,
      'x-timestamp': timestamp,
      'x-nonce': nonce,
      'x-signature': signature,
    };

    return new Promise((resolve, reject) => {
      const isHttps = this.endpoint.protocol === 'https:';
      const transport = isHttps ? https : http;

      const req = transport.request(
        {
          hostname: this.endpoint.hostname,
          port: this.endpoint.port || (isHttps ? 443 : 80),
          path: this.endpoint.pathname + this.endpoint.search,
          method,
          headers,
          timeout: 15000,
          // Enforce TLS certificate validation strictly
          rejectUnauthorized: true,
        },
        (res) => {
          let responseData = '';
          res.on('data', (chunk) => {
            responseData += chunk;
          });

          res.on('end', () => {
            if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
              try {
                const parsed = JSON.parse(responseData) as IngestResponse;
                resolve(parsed);
              } catch {
                resolve({
                  totalReceived: items.length,
                  processed: items.length,
                  skippedDuplicates: 0,
                  anomaliesDetected: 0,
                  attendanceRecorded: items.length,
                });
              }
            } else {
              reject(
                new Error(
                  `Server responded with HTTP ${res.statusCode}: ${responseData.slice(0, 200)}`,
                ),
              );
            }
          });
        },
      );

      req.on('error', (err) => {
        reject(new Error(`Network transport error: ${err.message}`));
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Ingest request timed out after 15 seconds'));
      });

      req.write(bodyString);
      req.end();
    });
  }
}
