import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import {
  EncryptedQueue,
  FakeDeviceDriver,
  SecureConfig,
  type RawDeviceEvent,
} from '../src/index.js';

const TEST_DIR = path.resolve('./bridge-agent/test-scratch');
const PASSPHRASE = 'test-encryption-passphrase-32bytes-long!';

describe('Bridge Agent Tests', () => {
  beforeEach(() => {
    if (fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  afterEach(() => {
    if (fs.existsSync(TEST_DIR)) {
      fs.rmSync(TEST_DIR, { recursive: true, force: true });
    }
  });

  it('enqueues events with AES-256-GCM encryption and peeks in FIFO order', async () => {
    const queue = new EncryptedQueue({
      queueDir: TEST_DIR,
      encryptionPassphrase: PASSPHRASE,
    });

    const event1: RawDeviceEvent = {
      deviceId: 'dev-001',
      personId: '1001',
      time: new Date('2026-11-19T08:00:00.000Z'),
      direction: 'IN',
      verifyMode: 'FINGERPRINT',
    };

    const event2: RawDeviceEvent = {
      deviceId: 'dev-001',
      personId: '1002',
      time: new Date('2026-11-19T08:00:05.000Z'),
      direction: 'IN',
      verifyMode: 'CARD',
      rawCardUid: 'E0040150AABBCCDD',
    };

    const id1 = await queue.enqueue(event1);
    const id2 = await queue.enqueue(event2);

    expect(await queue.size()).toBe(2);

    // Verify raw files on disk do NOT contain plaintext personId or card UID
    const files = fs.readdirSync(TEST_DIR).filter((f) => f.endsWith('.queue'));
    expect(files.length).toBe(2);
    const rawFile = fs.readFileSync(path.join(TEST_DIR, files[0]!), 'utf8');
    expect(rawFile).not.toContain('1001');
    expect(rawFile).not.toContain('E0040150AABBCCDD');

    // Peek batch in FIFO order
    const peeked = await queue.peekBatch(10);
    expect(peeked.length).toBe(2);
    expect(peeked[0]?.id).toBe(id1);
    expect(peeked[0]?.event.personId).toBe('1001');
    expect(peeked[1]?.id).toBe(id2);
    expect(peeked[1]?.event.personId).toBe('1002');
    expect(peeked[1]?.event.rawCardUid).toBe('E0040150AABBCCDD');

    // Ack first event
    await queue.ackBatch([id1]);
    expect(await queue.size()).toBe(1);

    const remaining = await queue.peekBatch(10);
    expect(remaining.length).toBe(1);
    expect(remaining[0]?.id).toBe(id2);
  });

  it('survives agent restart and recovers pending queue items from disk', async () => {
    // Instance 1 writes items and shuts down
    const queue1 = new EncryptedQueue({
      queueDir: TEST_DIR,
      encryptionPassphrase: PASSPHRASE,
    });

    await queue1.enqueue({
      deviceId: 'dev-001',
      personId: 'P-1234',
      time: new Date('2026-11-19T08:30:00.000Z'),
      direction: 'OUT',
    });

    // Simulate restart with Instance 2
    const queue2 = new EncryptedQueue({
      queueDir: TEST_DIR,
      encryptionPassphrase: PASSPHRASE,
    });

    expect(await queue2.size()).toBe(1);
    const peeked = await queue2.peekBatch(10);
    expect(peeked.length).toBe(1);
    expect(peeked[0]?.event.personId).toBe('P-1234');
    expect(peeked[0]?.event.direction).toBe('OUT');
  });

  it('detects file tampering via GCM auth tag, quarantines corrupted files, and continues', async () => {
    const queue = new EncryptedQueue({
      queueDir: TEST_DIR,
      encryptionPassphrase: PASSPHRASE,
    });

    // Enqueue two events
    await queue.enqueue({
      deviceId: 'dev-001',
      personId: 'TAMPER_TEST_1',
      time: new Date('2026-11-19T08:00:00.000Z'),
      direction: 'IN',
    });

    await queue.enqueue({
      deviceId: 'dev-001',
      personId: 'VALID_TEST_2',
      time: new Date('2026-11-19T08:00:10.000Z'),
      direction: 'IN',
    });

    // Tamper with the first queue file
    const files = fs
      .readdirSync(TEST_DIR)
      .filter((f) => f.endsWith('.queue'))
      .sort();
    const tamperedPath = path.join(TEST_DIR, files[0]!);
    const rawContent = JSON.parse(fs.readFileSync(tamperedPath, 'utf8'));

    // Flip bits in ciphertext
    const buf = Buffer.from(rawContent.ciphertext, 'hex');
    buf[0] = buf[0]! ^ 0xff;
    rawContent.ciphertext = buf.toString('hex');
    fs.writeFileSync(tamperedPath, JSON.stringify(rawContent), 'utf8');

    // Peek batch: should detect tamper, quarantine file 1, and return valid file 2
    const batch = await queue.peekBatch(10);
    expect(batch.length).toBe(1);
    expect(batch[0]?.event.personId).toBe('VALID_TEST_2');

    // Check quarantine directory
    const quarantineDir = path.join(TEST_DIR, 'quarantine');
    const corruptFiles = fs.readdirSync(quarantineDir);
    expect(corruptFiles.some((f) => f.endsWith('.corrupt'))).toBe(true);
    expect(corruptFiles.some((f) => f.endsWith('.reason.txt'))).toBe(true);
  });

  it('verifies cryptographically signed update packages and rejects unsigned/tampered ones', () => {
    // Generate RSA key pair for testing
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    });

    const updatePayload = Buffer.from('console.log("Smart Campus Bridge v2.0");');

    // Sign update payload with private key
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(updatePayload);
    const validSignature = signer.sign(privateKey).toString('hex');

    // 1. Valid signature passes
    const isValid = SecureConfig.verifyUpdatePackage(updatePayload, validSignature, publicKey);
    expect(isValid).toBe(true);

    // 2. Tampered payload fails
    const tamperedPayload = Buffer.from('console.log("Malicious update payload");');
    const isTamperedValid = SecureConfig.verifyUpdatePackage(
      tamperedPayload,
      validSignature,
      publicKey,
    );
    expect(isTamperedValid).toBe(false);

    // 3. Invalid signature string fails
    const isInvalidSigValid = SecureConfig.verifyUpdatePackage(
      updatePayload,
      'deadbeef00112233',
      publicKey,
    );
    expect(isInvalidSigValid).toBe(false);
  });

  it('driver event triggers queue insertion seamlessly', async () => {
    const queue = new EncryptedQueue({
      queueDir: TEST_DIR,
      encryptionPassphrase: PASSPHRASE,
    });

    const driver = new FakeDeviceDriver('dev-fake-1');
    driver.onEvent(async (event) => {
      await queue.enqueue(event);
    });

    await driver.connect();
    expect(driver.isConnected()).toBe(true);

    await driver.simulatePunch('P-STUDENT-99', {
      direction: 'IN',
      verifyMode: 'FINGERPRINT',
    });

    expect(await queue.size()).toBe(1);
    const peeked = await queue.peekBatch(10);
    expect(peeked[0]?.event.personId).toBe('P-STUDENT-99');
    expect(peeked[0]?.event.verifyMode).toBe('FINGERPRINT');

    await driver.disconnect();
    expect(driver.isConnected()).toBe(false);
  });
});
