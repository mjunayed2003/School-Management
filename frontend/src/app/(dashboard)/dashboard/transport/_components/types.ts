export type TransportTab = 'routes' | 'fleet' | 'trips' | 'settings';

export type VehicleTypeValue = 'BUS' | 'MINIBUS' | 'MICROBUS' | 'VAN' | 'OTHER';
export type TransportStaffTypeValue = 'DRIVER' | 'HELPER';
export type TripDirectionValue = 'ROUND_TRIP' | 'PICKUP_ONLY' | 'DROP_ONLY';
export type TripTypeValue = 'MORNING_PICKUP' | 'AFTERNOON_DROP' | 'SPECIAL_EVENT';
export type AttendanceEventValue = 'BOARDED' | 'ALIGHTED' | 'MISSED' | 'ABSENT';

export interface TransportStop {
  id: string;
  name: string;
  nameBn?: string | null;
  sequence: number;
  latitude?: number;
  longitude?: number;
  pickupTime?: string | null;
  dropTime?: string | null;
}

export interface TransportRoute {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
  startLocation?: string;
  endLocation?: string;
  monthlyFeeMinorUnits?: number | string;
  isActive?: boolean;
  stops?: TransportStop[];
  _count?: { studentAssignments?: number; assignedVehicles?: number };
}

export interface TransportVehicle {
  id: string;
  registrationNumber: string;
  vehicleType?: string;
  capacity?: number;
  status?: string;
  fitnessExpiryDate?: string;
  insuranceExpiryDate?: string;
  assignedRoute?: { id?: string; code?: string; name?: string } | null;
  tracker?: {
    id?: string;
    status?: string;
    imei?: string;
    lastPingAt?: string | null;
    lastLatitude?: number | null;
    lastLongitude?: number | null;
  } | null;
}

export interface VehicleDocumentAlert {
  vehicleId: string;
  registrationNumber: string;
  alertType: string;
  expiryDate: string;
  daysRemaining: number;
}

export interface TransportStaff {
  id: string;
  type: TransportStaffTypeValue | string;
  name: string;
  nameBn?: string | null;
  phone?: string;
  licenseNumber?: string | null;
  licenseExpiryDate?: string | null;
  isActive?: boolean;
}

export interface TransportAssignment {
  id: string;
  direction?: string;
  monthlyFeeMinorUnits?: number | string;
  effectiveFrom?: string;
  isActive?: boolean;
  student?: { id?: string; nameEn?: string; nameBn?: string; studentCode?: string };
  route?: { id?: string; name?: string; code?: string };
  pickupStop?: { id?: string; name?: string; pickupTime?: string | null };
}

export interface TransportTrip {
  id: string;
  tripType: TripTypeValue | string;
  status: string;
  tripDate: string;
  startedAt?: string | null;
  completedAt?: string | null;
  route?: { id?: string; code?: string; name?: string };
  vehicle?: { id?: string; registrationNumber?: string; vehicleType?: string };
  driver?: { id?: string; name?: string; phone?: string };
  helper?: { id?: string; name?: string; phone?: string } | null;
  _count?: { attendances?: number };
}

export interface FleetVehicleTrackingView {
  vehicleId: string;
  registrationNumber: string;
  routeName?: string | null;
  status: string;
  latitude?: number | null;
  longitude?: number | null;
  speedKmh?: number | null;
  lastPingAt?: string | null;
  trackerOnline?: boolean;
}

export interface TransportConfigData {
  id?: string;
  maxSpeedKmh: number;
  lateArrivalThresholdMinutes: number;
  trailRetentionDays: number;
  notifyGuardiansOnBoarding: boolean;
  notifyGuardiansOnAlighting: boolean;
  notifyGuardiansOnAlerts: boolean;
}

export interface StudentOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
}

export function extractArray<T>(res: unknown): T[] {
  return extractPaginated<T>(res).items;
}

export function extractPaginated<T>(res: unknown): PaginatedResult<T> {
  if (Array.isArray(res)) {
    return { items: res as T[], total: res.length };
  }
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    const list = Array.isArray(obj.data)
      ? (obj.data as T[])
      : Array.isArray(obj.items)
        ? (obj.items as T[])
        : [];
    const total = typeof obj.total === 'number' ? obj.total : list.length;
    return { items: list, total };
  }
  return { items: [], total: 0 };
}

export function toMinorUnitsNumber(val: number | string | undefined | null): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatBdt(poisha: number | string | undefined | null): string {
  const safe = toMinorUnitsNumber(poisha);
  return `BDT ${(safe / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
