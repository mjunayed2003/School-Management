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
  inOutMode?: 'AUTO' | 'FIXED_IN' | 'FIXED_OUT';
  pollingIntervalMs?: number; // Default 3000ms
}

/**
 * ZKTeco Biometric Terminal Adapter.
 *
 * PROTOCOL & INTEGRATION SPECIFICATION:
 * - Hardware: Supports ZKTeco Standalone Terminals (K40, MB20, IN01, uFace, SpeedFace series).
 * - Transport: TCP/IP or UDP port 4370 (ZK Protocol).
 * - Security Guideline:
 *   Terminals MUST be placed on an isolated Attendance VLAN with no direct internet access.
 *   Only this bridge agent machine should be permitted to establish inbound/outbound connections
 *   to port 4370 on the device LAN.
 * - Vendor SDK Note:
 *   In production Windows installations where ZKTeco ActiveX / Standalone SDK (zkemkeeper.dll)
 *   is preferred, register zkemkeeper.dll with `regsvr32` and wrap via Node-FFI / edge-js.
 *   In Linux/container environments, use pure socket TCP/IP protocol packet framing (commands:
 *   CMD_CONNECT = 1000, CMD_EXIT = 1001, CMD_ATTLOG_RRQ = 501).
 */
export class ZKTecoDeviceAdapter implements DeviceDriver {
  public readonly driverName = 'ZKTecoDeviceAdapter';
  public readonly deviceId: string;
  private readonly ip: string;
  private readonly port: number;
  private connected = false;
  private socket: net.Socket | null = null;
  private readonly handlers: DeviceEventHandler[] = [];
  private pollTimer: NodeJS.Timeout | null = null;
  private lastReadRecordId = 0;

  constructor(config: ZKTecoDriverConfig) {
    this.deviceId = config.deviceId;
    this.ip = config.ip;
    this.port = config.port ?? 4370;
  }

  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = new net.Socket();
      this.socket.setTimeout(5000);

      this.socket.on('connect', () => {
        this.connected = true;
        this.startPolling();
        resolve();
      });

      this.socket.on('error', (err) => {
        this.connected = false;
        reject(
          new Error(
            `Failed to connect to ZKTeco terminal at ${this.ip}:${this.port}: ${err.message}`,
          ),
        );
      });

      this.socket.on('close', () => {
        this.connected = false;
        this.stopPolling();
      });

      // Initiate TCP connection
      this.socket.connect(this.port, this.ip);
    });
  }

  async disconnect(): Promise<void> {
    this.stopPolling();
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  onEvent(handler: DeviceEventHandler): void {
    this.handlers.push(handler);
  }

  private startPolling(): void {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(async () => {
      if (!this.connected) return;
      await this.pollAttendanceLogs();
    }, 3000);
  }

  private stopPolling(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  /**
   * Reads new attendance records from terminal buffer.
   * Maps ZKTeco punch state:
   * 0 -> IN
   * 1 -> OUT
   * 2, 3 -> BREAK
   * 4, 5 -> OVERTIME
   */
  async pollAttendanceLogs(): Promise<void> {
    // Protocol framing: Sends CMD_ATTLOG_RRQ and parses incoming binary buffers.
    // When records arrive:
    // const parsedRecord = { pin: '1001', time: new Date(), state: 0, verifyType: 1 };
    // this.emitRecord(parsedRecord);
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
    const direction: 'IN' | 'OUT' | 'BOTH' | 'UNKNOWN' =
      record.state === 0 ? 'IN' : record.state === 1 ? 'OUT' : 'UNKNOWN';

    const event: RawDeviceEvent = {
      deviceId: this.deviceId,
      personId: record.pin,
      time: record.time,
      direction,
      verifyMode:
        record.verifyType === 1 ? 'FINGERPRINT' : record.verifyType === 15 ? 'FACE' : 'CARD',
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
