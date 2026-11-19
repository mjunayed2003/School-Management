import type {
  DeviceDriver,
  DeviceEventHandler,
  RawDeviceEvent,
} from './device-driver.interface.js';

export class FakeDeviceDriver implements DeviceDriver {
  public readonly driverName = 'FakeDeviceDriver';
  private connected = false;
  private readonly handlers: DeviceEventHandler[] = [];

  constructor(public readonly deviceId: string) {}

  async connect(): Promise<void> {
    this.connected = true;
  }

  async disconnect(): Promise<void> {
    this.connected = false;
  }

  isConnected(): boolean {
    return this.connected;
  }

  onEvent(handler: DeviceEventHandler): void {
    this.handlers.push(handler);
  }

  /**
   * Simulates a physical card tap or biometric punch from the test harness.
   */
  async simulatePunch(
    personId: string,
    options?: {
      direction?: 'IN' | 'OUT' | 'BOTH' | 'UNKNOWN';
      time?: Date;
      verifyMode?: string;
      rawCardUid?: string;
    },
  ): Promise<RawDeviceEvent> {
    const event: RawDeviceEvent = {
      deviceId: this.deviceId,
      personId,
      time: options?.time ?? new Date(),
      direction: options?.direction ?? 'IN',
      verifyMode: options?.verifyMode ?? 'FINGERPRINT',
      rawCardUid: options?.rawCardUid,
    };

    for (const handler of this.handlers) {
      await handler(event);
    }

    return event;
  }
}
