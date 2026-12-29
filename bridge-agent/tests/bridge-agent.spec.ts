import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as net from 'net';
import * as path from 'path';
import * as crypto from 'crypto';
import {
  EncryptedQueue,
  FakeDeviceDriver,
  SecureConfig,
  ZKTecoDeviceAdapter,
  ZK_ATTLOG_RECORD_SIZE,
  ZK_CMD_ACK_OK,
  ZK_CMD_ACK_UNAUTH,
  ZK_CMD_ATTLOG_RRQ,
  ZK_CMD_AUTH,
  ZK_CMD_CONNECT,
  ZK_CMD_DATA,
  ZK_CMD_EXIT,
  ZK_CMD_FREE_DATA,
  ZK_CMD_PREPARE_DATA,
  buildZkTcpPacket,
  buildBridgeCliConfig,
  buildBridgeCliConfigs,
  encodeZkTimestamp,
  parseZkPacket,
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

  it('ZKTecoDeviceAdapter connects over TCP, parses 40-byte attendance logs, converts Asia/Dhaka time, and deduplicates polls', async () => {
    function buildAttendanceRecord(
      uid: number,
      pin: string,
      verifyType: number,
      dateUtc: Date,
      state: number,
    ): Buffer {
      const rec = Buffer.alloc(ZK_ATTLOG_RECORD_SIZE, 0);
      rec.writeUInt16LE(uid, 0);
      rec.write(pin, 2, 'ascii');
      rec.writeUInt8(verifyType, 26);
      rec.writeUInt32LE(encodeZkTimestamp(dateUtc, 360), 27);
      rec.writeUInt8(state, 31);
      return rec;
    }

    const punch1Time = new Date('2026-12-19T02:15:30.000Z'); // 08:15:30 Asia/Dhaka
    const punch2Time = new Date('2026-12-19T08:05:00.000Z'); // 14:05:00 Asia/Dhaka
    const recordsBuf = Buffer.concat([
      buildAttendanceRecord(1, '1001', 1, punch1Time, 0), // Fingerprint IN
      buildAttendanceRecord(2, '1002', 4, punch2Time, 1), // RFID Card OUT
    ]);
    const sizePrefix = Buffer.alloc(4);
    sizePrefix.writeUInt32LE(recordsBuf.length, 0);
    const fullAttLogPayload = Buffer.concat([sizePrefix, recordsBuf]);

    const receivedCommands: number[] = [];
    const sessionId = 4242;

    const mockTerminal = net.createServer((socket) => {
      let rx = Buffer.alloc(0);
      socket.on('data', (chunk) => {
        rx = Buffer.concat([rx, chunk]);
        while (rx.length >= 8) {
          const zkLen = rx.readUInt32LE(4);
          if (rx.length < 8 + zkLen) break;
          const pkt = parseZkPacket(rx.subarray(8, 8 + zkLen));
          rx = rx.subarray(8 + zkLen);
          if (!pkt) continue;

          receivedCommands.push(pkt.command);

          if (pkt.command === ZK_CMD_CONNECT) {
            // Require CommKey auth handshake
            socket.write(buildZkTcpPacket(ZK_CMD_ACK_UNAUTH, sessionId, pkt.replyId));
          } else if (pkt.command === ZK_CMD_AUTH) {
            socket.write(buildZkTcpPacket(ZK_CMD_ACK_OK, sessionId, pkt.replyId));
          } else if (pkt.command === ZK_CMD_ATTLOG_RRQ) {
            // Multi-packet transfer: PREPARE_DATA followed by two DATA chunks
            const totalSizeBuf = Buffer.alloc(4);
            totalSizeBuf.writeUInt32LE(fullAttLogPayload.length, 0);
            socket.write(
              buildZkTcpPacket(ZK_CMD_PREPARE_DATA, sessionId, pkt.replyId, totalSizeBuf),
            );
            const mid = Math.floor(fullAttLogPayload.length / 2);
            socket.write(
              buildZkTcpPacket(
                ZK_CMD_DATA,
                sessionId,
                pkt.replyId,
                fullAttLogPayload.subarray(0, mid),
              ),
            );
            socket.write(
              buildZkTcpPacket(
                ZK_CMD_DATA,
                sessionId,
                pkt.replyId,
                fullAttLogPayload.subarray(mid),
              ),
            );
          } else if (pkt.command === ZK_CMD_FREE_DATA || pkt.command === ZK_CMD_EXIT) {
            socket.write(buildZkTcpPacket(ZK_CMD_ACK_OK, sessionId, pkt.replyId));
          }
        }
      });
    });

    await new Promise<void>((resolve) => mockTerminal.listen(0, '127.0.0.1', resolve));
    const address = mockTerminal.address() as net.AddressInfo;

    const queue = new EncryptedQueue({
      queueDir: TEST_DIR,
      encryptionPassphrase: PASSPHRASE,
    });

    const adapter = new ZKTecoDeviceAdapter({
      deviceId: 'dev-zk-01',
      ip: '127.0.0.1',
      port: address.port,
      commKey: 1234,
      pollingIntervalMs: 60_000, // Trigger polls manually in test
      timezoneOffsetMinutes: 360,
    });

    adapter.onEvent(async (event) => {
      await queue.enqueue(event);
    });

    try {
      await adapter.connect();
      expect(adapter.isConnected()).toBe(true);

      const firstPollCount = await adapter.pollAttendanceLogs();
      expect(firstPollCount).toBe(2);

      // Second poll returns the same buffer; deduplication prevents re-emitting
      const secondPollCount = await adapter.pollAttendanceLogs();
      expect(secondPollCount).toBe(0);

      const items = await queue.peekBatch(10);
      expect(items).toHaveLength(2);
      expect(items[0]?.event.personId).toBe('1001');
      expect(items[0]?.event.direction).toBe('IN');
      expect(items[0]?.event.verifyMode).toBe('FINGERPRINT');
      expect(items[0]?.event.time.toISOString()).toBe(punch1Time.toISOString());

      expect(items[1]?.event.personId).toBe('1002');
      expect(items[1]?.event.direction).toBe('OUT');
      expect(items[1]?.event.verifyMode).toBe('CARD');
      expect(items[1]?.event.time.toISOString()).toBe(punch2Time.toISOString());

      await adapter.disconnect();
      expect(adapter.isConnected()).toBe(false);
      expect(receivedCommands).toContain(ZK_CMD_CONNECT);
      expect(receivedCommands).toContain(ZK_CMD_AUTH);
      expect(receivedCommands).toContain(ZK_CMD_ATTLOG_RRQ);
      expect(receivedCommands).toContain(ZK_CMD_FREE_DATA);
      expect(receivedCommands).toContain(ZK_CMD_EXIT);
    } finally {
      await adapter.disconnect();
      await new Promise<void>((resolve) => mockTerminal.close(() => resolve()));
    }
  });

  it('rejects corrupted ZKTeco packets with invalid checksums', () => {
    const validFrame = buildZkTcpPacket(ZK_CMD_ACK_OK, 100, 1, Buffer.from('hello'));
    const zkBody = Buffer.from(validFrame.subarray(8));
    expect(parseZkPacket(zkBody)).not.toBeNull();

    // Flip a payload byte without recomputing checksum
    zkBody[zkBody.length - 1] = zkBody[zkBody.length - 1]! ^ 0xff;
    expect(parseZkPacket(zkBody)).toBeNull();
  });

  it('validates bridge-agent CLI environment config and rejects insecure or missing settings', () => {
    const validEnv: NodeJS.ProcessEnv = {
      TENANT_ID: '11111111-1111-1111-1111-111111111111',
      DEVICE_ID: '33333333-3333-3333-3333-333333333333',
      DEVICE_SECRET: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      ENDPOINT_URL: 'https://api.smartcampus.edu.bd/api/v1/devices/events',
      ENCRYPTION_PASSPHRASE: 'strong-passphrase-at-least-16-chars',
      DRIVER_TYPE: 'zkteco',
      ZKTECO_IP: '192.168.10.201',
      ZKTECO_PORT: '4370',
      ZKTECO_COMM_KEY: '0',
    };

    const parsed = buildBridgeCliConfig(validEnv);
    expect(parsed.driverType).toBe('zkteco');
    expect(parsed.zkteco?.ip).toBe('192.168.10.201');
    expect(parsed.zkteco?.port).toBe(4370);

    // Negative: missing ZKTECO_IP
    const { ZKTECO_IP: _omit, ...missingIpEnv } = validEnv;
    expect(() => buildBridgeCliConfig(missingIpEnv)).toThrow(/ZKTECO_IP/);

    // Negative: insecure non-HTTPS remote URL
    expect(() =>
      buildBridgeCliConfig({
        ...validEnv,
        ENDPOINT_URL: 'http://api.smartcampus.edu.bd/api/v1/devices/events',
      }),
    ).toThrow(/Insecure endpointUrl/i);
  });

  it('supports multi-device Raspberry Pi hub configuration with isolated per-device queues and duplicate rejection', () => {
    const dev1Id = '33333333-3333-4333-8333-333333333331';
    const dev2Id = '33333333-3333-4333-8333-333333333332';
    const secret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

    const configs = buildBridgeCliConfigs({
      TENANT_ID: '11111111-1111-4111-8111-111111111111',
      ENDPOINT_URL: 'https://school-a.softdhara.com/api/v1/devices/events',
      ENCRYPTION_PASSPHRASE: 'strong-passphrase-at-least-16-chars',
      QUEUE_DIR: TEST_DIR,
      BRIDGE_DEVICES_JSON: JSON.stringify([
        { deviceId: dev1Id, deviceSecret: secret, ip: '192.168.0.201', port: 4370 },
        {
          deviceId: dev2Id,
          deviceSecret: secret,
          ip: '192.168.0.202',
          port: 4370,
          inOutMode: 'FIXED_IN',
        },
      ]),
    });

    expect(configs).toHaveLength(2);
    expect(configs[0]!.zkteco?.ip).toBe('192.168.0.201');
    expect(configs[1]!.zkteco?.ip).toBe('192.168.0.202');
    expect(configs[1]!.zkteco?.inOutMode).toBe('FIXED_IN');
    expect(configs[0]!.agentConfig.queueDir).not.toBe(configs[1]!.agentConfig.queueDir);
    expect(configs[0]!.agentConfig.queueDir).toContain(dev1Id);

    // Negative: duplicate deviceId rejected
    expect(() =>
      buildBridgeCliConfigs({
        TENANT_ID: '11111111-1111-4111-8111-111111111111',
        ENDPOINT_URL: 'https://school-a.softdhara.com/api/v1/devices/events',
        ENCRYPTION_PASSPHRASE: 'strong-passphrase-at-least-16-chars',
        BRIDGE_DEVICES_JSON: JSON.stringify([
          { deviceId: dev1Id, deviceSecret: secret, ip: '192.168.0.201' },
          { deviceId: dev1Id, deviceSecret: secret, ip: '192.168.0.202' },
        ]),
      }),
    ).toThrow(/Duplicate deviceId/i);
  });
});
