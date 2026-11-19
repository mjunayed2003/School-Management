import {
  DeviceType,
  DeviceStatus,
  DeviceEventDirection,
  DeviceTargetType,
  CardEnrollmentStatus,
  DeviceAnomalyType,
  DeviceAnomalySeverity,
  DeviceAnomalyStatus,
} from '@prisma/client';

export {
  DeviceType,
  DeviceStatus,
  DeviceEventDirection,
  DeviceTargetType,
  CardEnrollmentStatus,
  DeviceAnomalyType,
  DeviceAnomalySeverity,
  DeviceAnomalyStatus,
};

export interface RegisteredDeviceSecret {
  deviceId: string;
  name: string;
  deviceType: DeviceType;
  location: string;
  secret: string; // Plaintext shown ONCE
  secretLastFour: string;
  status: DeviceStatus;
  createdAt: Date;
}

export interface IngestedEventResult {
  eventId: string;
  personId: string;
  eventTime: string;
  direction: DeviceEventDirection;
  status: 'RECORDED' | 'DUPLICATE' | 'ANOMALY' | 'IGNORED_HOLIDAY' | 'LOCKED';
  anomalyType?: DeviceAnomalyType;
  message?: string;
}

export interface IngestBatchResult {
  totalReceived: number;
  recordedCount: number;
  duplicateCount: number;
  anomalyCount: number;
  results: IngestedEventResult[];
}

export interface DevicePrincipalContext {
  deviceId: string;
  tenantId: string;
  name: string;
  deviceType: DeviceType;
  location: string;
  status: DeviceStatus;
}
