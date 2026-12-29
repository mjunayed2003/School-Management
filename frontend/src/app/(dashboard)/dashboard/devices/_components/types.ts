export type DevicesTab = 'terminals' | 'cards' | 'mappings' | 'anomalies';

export type DeviceTypeValue =
  'BIOMETRIC' | 'RFID_GATE' | 'CARD_READER' | 'TURNSTILE' | 'FACE_RECOGNITION_TERMINAL';

export interface AttendanceDevice {
  id: string;
  tenantId?: string;
  name: string;
  deviceType?: DeviceTypeValue | string;
  serialNumber?: string | null;
  location?: string;
  ipAddress?: string | null;
  secretLastFour?: string | null;
  status?: 'ACTIVE' | 'INACTIVE' | 'REVOKED' | 'SUSPENDED' | string;
  lastSeenAt?: string | null;
  lastHeartbeatAt?: string | null;
}

export interface PersonSummary {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
  designation?: string;
}

export interface EnrolledCard {
  id: string;
  targetType: 'STUDENT' | 'TEACHER' | string;
  cardLastFour?: string;
  cardUidMasked?: string;
  status: 'ACTIVE' | 'LOST' | 'DEACTIVATED' | string;
  deactivationReason?: string | null;
  student?: PersonSummary | null;
  teacher?: PersonSummary | null;
  createdAt?: string;
}

export interface PersonMapping {
  id: string;
  personId: string;
  targetType: 'STUDENT' | 'TEACHER' | string;
  studentId?: string | null;
  teacherId?: string | null;
  deviceId?: string | null;
  student?: PersonSummary | null;
  teacher?: PersonSummary | null;
  device?: { id: string; name: string; location?: string } | null;
  createdAt?: string;
}

export interface DeviceAnomalyDetails {
  reason?: string;
  currentLocation?: string;
  priorLocation?: string;
  personId?: string;
  [key: string]: unknown;
}

export interface DeviceAnomaly {
  id: string;
  deviceId?: string;
  personId?: string;
  anomalyType?: string;
  severity?: 'LOW' | 'MEDIUM' | 'HIGH' | string;
  status?: 'PENDING_REVIEW' | 'DISMISSED' | 'CONFIRMED_ANOMALY' | 'RESOLVED' | string;
  description?: string;
  details?: DeviceAnomalyDetails | null;
  reviewNotes?: string | null;
  eventTime?: string | null;
  detectedAt?: string | null;
  createdAt?: string | null;
  device?: { id: string; name: string; location?: string; deviceType?: string } | null;
}

export interface PersonOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

export function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data as T[];
    if (Array.isArray(obj.items)) return obj.items as T[];
  }
  return [];
}

export function extractPaginated<T>(res: unknown): { items: T[]; total: number } {
  if (Array.isArray(res)) {
    return { items: res as T[], total: res.length };
  }
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    if (Array.isArray(obj.data)) {
      const items = obj.data as T[];
      const total = typeof obj.total === 'number' ? obj.total : items.length;
      return { items, total };
    }
    if (Array.isArray(obj.items)) {
      const items = obj.items as T[];
      const total = typeof obj.total === 'number' ? obj.total : items.length;
      return { items, total };
    }
  }
  return { items: [], total: 0 };
}

export function formatDateTimeDhaka(iso?: string | null): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  try {
    return date.toLocaleString('en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return date.toISOString();
  }
}
