import * as net from 'net';
import type {
  DeviceDriver,
  DeviceEventHandler,
  RawDeviceEvent,
} from './device-driver.interface.js';

export interface ZKTecoDriverConfig {
  deviceId: string;
  ip: string;
  port?: number; // Default 4370
  commKey?: number; // Optional ZKTeco device communication password (default 0)
  inOutMode?: 'AUTO' | 'FIXED_IN' | 'FIXED_OUT';
  pollingIntervalMs?: number; // Default 3000ms
  timeoutMs?: number; // Default 5000ms
  /**
   * Local timezone offset of the terminal clock in minutes relative to UTC.
   * Defaults to +360 (Asia/Dhaka, UTC+6).
   */
  timezoneOffsetMinutes?: number;
}

// ZKTeco TCP Protocol Constants
export const ZK_TCP_MAGIC = Buffer.from([0x50, 0x50, 0x82, 0x7d]);
export const ZK_CMD_CONNECT = 1000;
export const ZK_CMD_EXIT = 1001;
export const ZK_CMD_AUTH = 1102;
export const ZK_CMD_ATTLOG_RRQ = 13;
export const ZK_CMD_PREPARE_DATA = 1500;
export const ZK_CMD_DATA = 1501;
export const ZK_CMD_FREE_DATA = 1502;
export const ZK_CMD_ACK_OK = 2000;
export const ZK_CMD_ACK_ERROR = 2001;
export const ZK_CMD_ACK_DATA = 2002;
export const ZK_CMD_ACK_UNAUTH = 2005;

export const ZK_ATTLOG_RECORD_SIZE = 40;
const MAX_SEEN_KEYS = 50_000;

export interface ZkPacket {
  command: number;
  checksum: number;
  sessionId: number;
  replyId: number;
  payload: Buffer;
}

export interface ParsedZkAttendanceRecord {
  uid: number;
  pin: string;
  time: Date;
  state: number;
  verifyType: number;
}

/**
 * Computes the standard 16-bit one's-complement checksum used by ZKTeco TCP/UDP packets.
 */
export function computeZkChecksum(packet: Buffer): number {
  let sum = 0;
  for (let i = 0; i < packet.length; i += 2) {
    if (i === 2) continue; // Skip checksum field itself
    if (i + 1 < packet.length) {
      sum += packet.readUInt16LE(i);
    } else {
      sum += packet.readUInt8(i);
    }
    while (sum > 0xffff) {
      sum = (sum & 0xffff) + (sum >> 16);
    }
  }
  return ~sum & 0xffff;
}

/**
 * Encodes a ZKTeco TCP-framed packet (8-byte TCP header + 8-byte ZK header + payload).
 */
export function buildZkTcpPacket(
  command: number,
  sessionId: number,
  replyId: number,
  payload: Buffer = Buffer.alloc(0),
): Buffer {
  const zkLen = 8 + payload.length;
  const zkBuf = Buffer.alloc(zkLen);
  zkBuf.writeUInt16LE(command, 0);
  zkBuf.writeUInt16LE(0, 2);
  zkBuf.writeUInt16LE(sessionId & 0xffff, 4);
  zkBuf.writeUInt16LE(replyId & 0xffff, 6);
  if (payload.length > 0) {
    payload.copy(zkBuf, 8);
  }
  const checksum = computeZkChecksum(zkBuf);
  zkBuf.writeUInt16LE(checksum, 2);

  const frame = Buffer.alloc(8 + zkLen);
  ZK_TCP_MAGIC.copy(frame, 0);
  frame.writeUInt32LE(zkLen, 4);
  zkBuf.copy(frame, 8);
  return frame;
}

/**
 * Parses and checksum-verifies a single ZKTeco packet (without the 8-byte TCP wrapper).
 * Returns null if truncated or if checksum verification fails.
 */
export function parseZkPacket(zkBuf: Buffer): ZkPacket | null {
  if (zkBuf.length < 8) {
    return null;
  }
  const expectedChecksum = computeZkChecksum(zkBuf);
  const actualChecksum = zkBuf.readUInt16LE(2);
  if (expectedChecksum !== actualChecksum) {
    return null;
  }
  return {
    command: zkBuf.readUInt16LE(0),
    checksum: actualChecksum,
    sessionId: zkBuf.readUInt16LE(4),
    replyId: zkBuf.readUInt16LE(6),
    payload: zkBuf.subarray(8),
  };
}

/**
 * Scrambles the numeric ZKTeco CommKey with the session ID for CMD_AUTH.
 */
export function makeZkCommKeyPayload(commKey: number, sessionId: number, ticks = 50): Buffer {
  let k = 0;
  for (let i = 0; i < 32; i++) {
    if ((commKey & (1 << i)) !== 0) {
      k = ((k << 1) | 1) >>> 0;
    } else {
      k = (k << 1) >>> 0;
    }
  }
  k = (k + sessionId) >>> 0;

  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(k, 0);
  const b0 = buf[0]! ^ 0x5a; // 'Z'
  const b1 = buf[1]! ^ 0x4b; // 'K'
  const b2 = buf[2]! ^ 0x53; // 'S'
  const b3 = buf[3]! ^ 0x4f; // 'O'

  const swapped = Buffer.from([b2, b3, b0, b1]);
  const b = ticks & 0xff;
  return Buffer.from([swapped[0]! ^ b, swapped[1]! ^ b, b, swapped[3]! ^ b]);
}

/**
 * Decodes ZKTeco's 32-bit packed timestamp into a UTC Date using the terminal's timezone offset.
 */
export function decodeZkTimestamp(rawTime: number, timezoneOffsetMinutes = 360): Date {
  let t = rawTime >>> 0;
  const second = t % 60;
  t = Math.floor(t / 60);
  const minute = t % 60;
  t = Math.floor(t / 60);
  const hour = t % 24;
  t = Math.floor(t / 24);
  const day = (t % 31) + 1;
  t = Math.floor(t / 31);
  const month = (t % 12) + 1;
  t = Math.floor(t / 12);
  const year = t + 2000;

  const utcMs =
    Date.UTC(year, month - 1, day, hour, minute, second) - timezoneOffsetMinutes * 60_000;
  return new Date(utcMs);
}

/**
 * Encodes a UTC Date into ZKTeco's 32-bit packed timestamp in the terminal's local timezone.
 */
export function encodeZkTimestamp(date: Date, timezoneOffsetMinutes = 360): number {
  const local = new Date(date.getTime() + timezoneOffsetMinutes * 60_000);
  const year = local.getUTCFullYear() - 2000;
  const month = local.getUTCMonth() + 1;
  const day = local.getUTCDate();
  const hour = local.getUTCHours();
  const minute = local.getUTCMinutes();
  const second = local.getUTCSeconds();

  return (
    ((year * 12 + (month - 1)) * 31 + (day - 1)) * 86400 + (hour * 3600 + minute * 60 + second)
  );
}

/**
 * Parses a buffer of 40-byte ZKTeco binary attendance log records.
 * Handles the optional 4-byte total-size prefix emitted by ZK terminals.
 */
export function parseZkAttendanceRecords(
  data: Buffer,
  timezoneOffsetMinutes = 360,
): ParsedZkAttendanceRecord[] {
  if (data.length < ZK_ATTLOG_RECORD_SIZE) {
    return [];
  }

  // ZKTeco terminals commonly prepend a 4-byte little-endian payload size before the 40-byte records
  let offset = 0;
  if (data.length >= 4 + ZK_ATTLOG_RECORD_SIZE && (data.length - 4) % ZK_ATTLOG_RECORD_SIZE === 0) {
    offset = 4;
  }

  const records: ParsedZkAttendanceRecord[] = [];
  for (; offset + ZK_ATTLOG_RECORD_SIZE <= data.length; offset += ZK_ATTLOG_RECORD_SIZE) {
    const slice = data.subarray(offset, offset + ZK_ATTLOG_RECORD_SIZE);
    const uid = slice.readUInt16LE(0);
    const rawUserBytes = slice.subarray(2, 26);
    const nullIndex = rawUserBytes.indexOf(0);
    const pin = (nullIndex >= 0 ? rawUserBytes.subarray(0, nullIndex) : rawUserBytes)
      .toString('ascii')
      .trim();

    if (!pin) continue;

    const verifyType = slice.readUInt8(26);
    const rawTime = slice.readUInt32LE(27);
    const state = slice.readUInt8(31);
    const time = decodeZkTimestamp(rawTime, timezoneOffsetMinutes);

    if (isNaN(time.getTime())) continue;

    records.push({ uid, pin, time, state, verifyType });
  }

  return records;
}

/**
 * ZKTeco Biometric Terminal Adapter (Pure TCP/IP Port 4370).
 *
 * PROTOCOL & INTEGRATION SPECIFICATION:
 * - Hardware: Supports ZKTeco Standalone Terminals (K40, MB20, IN01, uFace, SpeedFace series).
 * - Transport: TCP/IP port 4370 (ZK TCP framed binary protocol).
 * - Commands implemented:
 *   CMD_CONNECT (1000), CMD_AUTH (1102), CMD_ATTLOG_RRQ (13),
 *   CMD_PREPARE_DATA (1500), CMD_DATA (1501), CMD_FREE_DATA (1502), CMD_EXIT (1001).
 * - Biometric Privacy:
 *   Only reads attendance log records (PIN, verifyMode, timestamp, punchState).
 *   Never requests or transmits fingerprint/face templates.
 */
export class ZKTecoDeviceAdapter implements DeviceDriver {
  public readonly driverName = 'ZKTecoDeviceAdapter';
  public readonly deviceId: string;
  private readonly ip: string;
  private readonly port: number;
  private readonly commKey: number;
  private readonly inOutMode: 'AUTO' | 'FIXED_IN' | 'FIXED_OUT';
  private readonly pollingIntervalMs: number;
  private readonly timeoutMs: number;
  private readonly timezoneOffsetMinutes: number;

  private connected = false;
  private socket: net.Socket | null = null;
  private sessionId = 0;
  private replyId = 0;
  private rxBuffer: Buffer = Buffer.alloc(0);
  private packetQueue: ZkPacket[] = [];
  private packetWaiters: Array<{
    resolve: (pkt: ZkPacket) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
  }> = [];

  private readonly handlers: DeviceEventHandler[] = [];
  private pollTimer: NodeJS.Timeout | null = null;
  private pollingInProgress = false;
  private readonly seenRecordKeys = new Set<string>();

  constructor(config: ZKTecoDriverConfig) {
    this.deviceId = config.deviceId;
    this.ip = config.ip;
    this.port = config.port ?? 4370;
    this.commKey = config.commKey ?? 0;
    this.inOutMode = config.inOutMode ?? 'AUTO';
    this.pollingIntervalMs = config.pollingIntervalMs ?? 3000;
    this.timeoutMs = config.timeoutMs ?? 5000;
    this.timezoneOffsetMinutes = config.timezoneOffsetMinutes ?? 360;
  }

  async connect(): Promise<void> {
    if (this.connected) return;

    await new Promise<void>((resolve, reject) => {
      const sock = new net.Socket();
      this.socket = sock;
      this.rxBuffer = Buffer.alloc(0);
      this.packetQueue = [];
      this.sessionId = 0;
      this.replyId = 0;

      const onConnectError = (err: Error) => {
        this.cleanupSocket();
        reject(
          new Error(
            `Failed to connect to ZKTeco terminal at ${this.ip}:${this.port}: ${err.message}`,
          ),
        );
      };

      sock.setTimeout(this.timeoutMs);
      sock.once('error', onConnectError);

      sock.once('connect', () => {
        sock.removeListener('error', onConnectError);
        sock.setTimeout(0); // Per-command timeouts are managed explicitly
        this.attachSocketListeners(sock);
        resolve();
      });

      sock.connect(this.port, this.ip);
    });

    // Perform ZK session handshake (CMD_CONNECT, and CMD_AUTH if required)
    try {
      const connectReply = await this.sendCommand(ZK_CMD_CONNECT);
      this.sessionId = connectReply.sessionId;

      if (connectReply.command === ZK_CMD_ACK_UNAUTH) {
        const authPayload = makeZkCommKeyPayload(this.commKey, this.sessionId);
        const authReply = await this.sendCommand(ZK_CMD_AUTH, authPayload);
        if (authReply.command !== ZK_CMD_ACK_OK) {
          throw new Error(`ZKTeco authentication rejected (command=${authReply.command})`);
        }
      } else if (connectReply.command !== ZK_CMD_ACK_OK) {
        throw new Error(`ZKTeco handshake rejected (command=${connectReply.command})`);
      }

      this.connected = true;
      this.startPolling();
    } catch (err) {
      this.cleanupSocket();
      throw err;
    }
  }

  async disconnect(): Promise<void> {
    this.stopPolling();
    if (this.connected && this.socket && !this.socket.destroyed) {
      try {
        await this.sendCommand(ZK_CMD_EXIT);
      } catch {
        // Ignore transport errors during teardown
      }
    }
    this.cleanupSocket();
  }

  isConnected(): boolean {
    return this.connected;
  }

  onEvent(handler: DeviceEventHandler): void {
    this.handlers.push(handler);
  }

  private attachSocketListeners(sock: net.Socket): void {
    sock.on('data', (chunk: Buffer) => {
      this.handleIncomingData(chunk);
    });

    sock.on('error', (err: Error) => {
      this.rejectAllWaiters(new Error(`ZKTeco socket error: ${err.message}`));
      this.cleanupSocket();
    });

    sock.on('close', () => {
      this.rejectAllWaiters(new Error('ZKTeco socket closed'));
      this.connected = false;
      this.stopPolling();
    });
  }

  private handleIncomingData(chunk: Buffer): void {
    this.rxBuffer = Buffer.concat([this.rxBuffer, chunk]);

    while (this.rxBuffer.length >= 8) {
      // Locate ZK TCP magic header to resynchronize if stream contains noise
      const magicIdx = this.rxBuffer.indexOf(ZK_TCP_MAGIC);
      if (magicIdx === -1) {
        // Keep last 3 bytes in case magic header spans chunk boundary
        this.rxBuffer = this.rxBuffer.subarray(Math.max(0, this.rxBuffer.length - 3));
        return;
      }
      if (magicIdx > 0) {
        this.rxBuffer = this.rxBuffer.subarray(magicIdx);
      }
      if (this.rxBuffer.length < 8) {
        return;
      }

      const zkLen = this.rxBuffer.readUInt32LE(4);
      // Guard against malformed/oversized frames (> 4 MB)
      if (zkLen < 8 || zkLen > 4 * 1024 * 1024) {
        this.rxBuffer = this.rxBuffer.subarray(4);
        continue;
      }

      const frameTotal = 8 + zkLen;
      if (this.rxBuffer.length < frameTotal) {
        return; // Wait for more bytes
      }

      const zkBody = this.rxBuffer.subarray(8, frameTotal);
      this.rxBuffer = this.rxBuffer.subarray(frameTotal);

      const parsed = parseZkPacket(zkBody);
      if (!parsed) {
        // Corrupted checksum — discard packet safely
        continue;
      }

      const waiter = this.packetWaiters.shift();
      if (waiter) {
        clearTimeout(waiter.timer);
        waiter.resolve(parsed);
      } else {
        this.packetQueue.push(parsed);
      }
    }
  }

  private nextPacket(timeoutMs = this.timeoutMs): Promise<ZkPacket> {
    const queued = this.packetQueue.shift();
    if (queued) {
      return Promise.resolve(queued);
    }

    return new Promise<ZkPacket>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.packetWaiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) {
          this.packetWaiters.splice(idx, 1);
        }
        reject(new Error(`ZKTeco response timed out after ${timeoutMs}ms`));
      }, timeoutMs);

      this.packetWaiters.push({ resolve, reject, timer });
    });
  }

  private async sendCommand(command: number, payload: Buffer = Buffer.alloc(0)): Promise<ZkPacket> {
    if (!this.socket || this.socket.destroyed) {
      throw new Error('ZKTeco socket is not connected');
    }

    this.replyId = (this.replyId + 1) & 0xffff;
    const frame = buildZkTcpPacket(command, this.sessionId, this.replyId, payload);

    await new Promise<void>((resolve, reject) => {
      this.socket!.write(frame, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });

    return this.nextPacket();
  }

  private rejectAllWaiters(err: Error): void {
    while (this.packetWaiters.length > 0) {
      const waiter = this.packetWaiters.shift()!;
      clearTimeout(waiter.timer);
      waiter.reject(err);
    }
  }

  private cleanupSocket(): void {
    this.stopPolling();
    this.rejectAllWaiters(new Error('ZKTeco adapter disconnected'));
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.destroy();
      this.socket = null;
    }
    this.connected = false;
    this.sessionId = 0;
    this.rxBuffer = Buffer.alloc(0);
    this.packetQueue = [];
  }

  private startPolling(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
      if (!this.connected || this.pollingInProgress) return;
      void this.pollAttendanceLogs().catch(() => {
        // Polling errors are non-fatal; next interval retries
      });
    }, this.pollingIntervalMs);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  /**
   * Reads attendance log records from the ZKTeco terminal using CMD_ATTLOG_RRQ.
   * Supports both single-packet (CMD_DATA) and multi-packet (CMD_PREPARE_DATA + CMD_DATA) transfers,
   * and emits only previously unseen records to registered handlers.
   */
  async pollAttendanceLogs(): Promise<number> {
    if (!this.connected || this.pollingInProgress) {
      return 0;
    }

    this.pollingInProgress = true;
    try {
      const reply = await this.sendCommand(ZK_CMD_ATTLOG_RRQ);
      let rawLogBuffer: Buffer | null = null;

      if (reply.command === ZK_CMD_DATA || reply.command === ZK_CMD_ACK_DATA) {
        rawLogBuffer = reply.payload;
      } else if (reply.command === ZK_CMD_PREPARE_DATA) {
        const expectedSize = reply.payload.length >= 4 ? reply.payload.readUInt32LE(0) : 0;
        const chunks: Buffer[] = [];
        let received = 0;

        while (received < expectedSize) {
          const pkt = await this.nextPacket();
          if (pkt.command === ZK_CMD_DATA || pkt.command === ZK_CMD_ACK_DATA) {
            chunks.push(pkt.payload);
            received += pkt.payload.length;
          } else if (pkt.command === ZK_CMD_ACK_OK) {
            break;
          } else if (pkt.command === ZK_CMD_ACK_ERROR) {
            throw new Error('ZKTeco terminal returned CMD_ACK_ERROR during log transfer');
          }
        }

        // Release device data buffer cleanly
        try {
          await this.sendCommand(ZK_CMD_FREE_DATA);
        } catch {
          // Non-fatal if terminal auto-freed buffer
        }

        rawLogBuffer = Buffer.concat(chunks);
      } else if (reply.command === ZK_CMD_ACK_OK) {
        // Empty log buffer
        return 0;
      } else {
        return 0;
      }

      if (!rawLogBuffer || rawLogBuffer.length === 0) {
        return 0;
      }

      const records = parseZkAttendanceRecords(rawLogBuffer, this.timezoneOffsetMinutes);
      let emittedCount = 0;

      for (const rec of records) {
        const dedupKey = `${rec.pin}|${rec.time.toISOString()}|${rec.state}`;
        if (this.seenRecordKeys.has(dedupKey)) {
          continue;
        }
        if (this.seenRecordKeys.size >= MAX_SEEN_KEYS) {
          // Evict oldest insertion to keep memory bounded
          const oldest = this.seenRecordKeys.values().next().value;
          if (oldest !== undefined) {
            this.seenRecordKeys.delete(oldest);
          }
        }
        this.seenRecordKeys.add(dedupKey);

        await this.emitRecord({
          pin: rec.pin,
          time: rec.time,
          state: rec.state,
          verifyType: rec.verifyType,
        });
        emittedCount++;
      }

      return emittedCount;
    } finally {
      this.pollingInProgress = false;
    }
  }

  /**
   * Helper to dispatch parsed raw event to all registered handlers.
   */
  async emitRecord(record: {
    pin: string;
    time: Date;
    state: number;
    verifyType?: number;
    cardUid?: string;
  }): Promise<void> {
    let direction: 'IN' | 'OUT' | 'BOTH' | 'UNKNOWN';
    if (this.inOutMode === 'FIXED_IN') {
      direction = 'IN';
    } else if (this.inOutMode === 'FIXED_OUT') {
      direction = 'OUT';
    } else {
      direction = record.state === 0 ? 'IN' : record.state === 1 ? 'OUT' : 'UNKNOWN';
    }

    const verifyMode =
      record.verifyType === 1
        ? 'FINGERPRINT'
        : record.verifyType === 15
          ? 'FACE'
          : record.verifyType === 4
            ? 'CARD'
            : record.verifyType === 0 || record.verifyType === 3
              ? 'PASSWORD'
              : 'CARD';

    const event: RawDeviceEvent = {
      deviceId: this.deviceId,
      personId: record.pin,
      time: record.time,
      direction,
      verifyMode,
      rawCardUid: record.cardUid,
    };

    for (const handler of this.handlers) {
      try {
        await handler(event);
      } catch (_err) {
        // Handlers are expected to catch and enqueue reliably
      }
    }
  }
}
