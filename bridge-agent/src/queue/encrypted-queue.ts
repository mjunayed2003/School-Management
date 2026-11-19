import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import type { RawDeviceEvent } from '../drivers/device-driver.interface.js';

export interface EncryptedQueueItem {
  id: string;
  filePath: string;
  event: RawDeviceEvent;
}

export interface EncryptedQueueConfig {
  queueDir: string;
  encryptionPassphrase: string;
}

interface EncryptedPayloadBundle {
  version: number;
  iv: string; // Hex
  tag: string; // Hex
  ciphertext: string; // Hex
}

export class EncryptedQueue {
  private readonly queueDir: string;
  private readonly quarantineDir: string;
  private readonly key: Buffer;

  constructor(config: EncryptedQueueConfig) {
    this.queueDir = path.resolve(config.queueDir);
    this.quarantineDir = path.join(this.queueDir, 'quarantine');

    if (!fs.existsSync(this.queueDir)) {
      fs.mkdirSync(this.queueDir, { recursive: true, mode: 0o700 });
    }
    if (!fs.existsSync(this.quarantineDir)) {
      fs.mkdirSync(this.quarantineDir, { recursive: true, mode: 0o700 });
    }

    // Derive 256-bit encryption key via PBKDF2
    this.key = crypto.pbkdf2Sync(
      config.encryptionPassphrase,
      'smart-campus-bridge-local-salt',
      100_000,
      32,
      'sha256',
    );
  }

  /**
   * Encrypts and enqueues a raw device event to disk atomically.
   */
  async enqueue(event: RawDeviceEvent): Promise<string> {
    const timestamp = Date.now().toString().padStart(16, '0');
    const randomSuffix = crypto.randomBytes(4).toString('hex');
    const id = `${timestamp}_${randomSuffix}`;
    const filename = `${id}.queue`;
    const finalPath = path.join(this.queueDir, filename);
    const tempPath = path.join(this.queueDir, `${filename}.tmp`);

    const plaintext = JSON.stringify({
      ...event,
      time: event.time.toISOString(),
    });

    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    const bundle: EncryptedPayloadBundle = {
      version: 1,
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      ciphertext: encrypted.toString('hex'),
    };

    // Atomic write
    await fs.promises.writeFile(tempPath, JSON.stringify(bundle), {
      encoding: 'utf8',
      mode: 0o600,
    });
    await fs.promises.rename(tempPath, finalPath);

    return id;
  }

  /**
   * Peeks the oldest queued items up to batch size, preserving FIFO order.
   * If any file is tampered, moves it to quarantine and skips to avoid queue lock.
   */
  async peekBatch(limit = 100): Promise<EncryptedQueueItem[]> {
    const files = (await fs.promises.readdir(this.queueDir))
      .filter((f) => f.endsWith('.queue'))
      .sort(); // Natural chronological sort due to timestamp prefix

    const items: EncryptedQueueItem[] = [];

    for (const file of files) {
      if (items.length >= limit) break;

      const filePath = path.join(this.queueDir, file);
      const id = file.replace('.queue', '');

      try {
        const rawContent = await fs.promises.readFile(filePath, 'utf8');
        const bundle = JSON.parse(rawContent) as EncryptedPayloadBundle;

        const iv = Buffer.from(bundle.iv, 'hex');
        const tag = Buffer.from(bundle.tag, 'hex');
        const ciphertext = Buffer.from(bundle.ciphertext, 'hex');

        const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
        decipher.setAuthTag(tag);

        const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
        const parsed = JSON.parse(decrypted.toString('utf8'));

        items.push({
          id,
          filePath,
          event: {
            ...parsed,
            time: new Date(parsed.time),
          },
        });
      } catch (err) {
        // Tamper or corruption detected! Quarantine immediately
        await this.quarantine(filePath, file, (err as Error).message);
      }
    }

    return items;
  }

  /**
   * Confirms successful transmission and deletes items from queue.
   */
  async ackBatch(ids: string[]): Promise<void> {
    for (const id of ids) {
      const filename = `${id}.queue`;
      const filePath = path.join(this.queueDir, filename);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath);
      }
    }
  }

  /**
   * Moves a corrupted or tampered file to quarantine.
   */
  async quarantine(filePath: string, filename: string, reason: string): Promise<void> {
    const dest = path.join(this.quarantineDir, `${filename}.corrupt`);
    if (fs.existsSync(filePath)) {
      await fs.promises.rename(filePath, dest);
    }
    const reportPath = path.join(this.quarantineDir, `${filename}.reason.txt`);
    await fs.promises.writeFile(
      reportPath,
      `Quarantined at: ${new Date().toISOString()}\nReason: ${reason}\n`,
      'utf8',
    );
  }

  /**
   * Returns current pending queue length.
   */
  async size(): Promise<number> {
    const files = await fs.promises.readdir(this.queueDir);
    return files.filter((f) => f.endsWith('.queue')).length;
  }
}
