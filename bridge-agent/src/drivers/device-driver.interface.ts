export interface RawDeviceEvent {
  personId: string;
  time: Date;
  direction: 'IN' | 'OUT' | 'BOTH' | 'UNKNOWN';
  verifyMode?: string;
  rawCardUid?: string;
  deviceId: string;
}

export type DeviceEventHandler = (event: RawDeviceEvent) => Promise<void>;

export interface DeviceDriver {
  readonly deviceId: string;
  readonly driverName: string;

  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  onEvent(handler: DeviceEventHandler): void;
}
