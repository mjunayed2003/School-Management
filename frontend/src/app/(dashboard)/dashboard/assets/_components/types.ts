export type AssetTab =
  'register' | 'transfers' | 'maintenance' | 'governance' | 'verification' | 'bookings';

export type DepreciationMethodValue = 'STRAIGHT_LINE' | 'REDUCING_BALANCE' | 'NONE';
export type AssetStatusValue =
  'IN_USE' | 'IN_STORE' | 'UNDER_MAINTENANCE' | 'DISPOSED' | 'WRITTEN_OFF' | 'LOST';
export type MaintenancePriorityValue = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type MaintenanceStatusValue =
  'REQUESTED' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type DisposalMethodValue = 'SCRAP' | 'SALE' | 'DONATION' | 'WRITE_OFF';
export type VerificationConditionValue = 'GOOD' | 'DAMAGED' | 'NEEDS_REPAIR';

export interface AssetCategory {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
  depreciationMethod?: DepreciationMethodValue;
  defaultUsefulLifeMonths?: number;
  depreciationRateBasisPoints?: number;
  isActive?: boolean;
}

export interface AssetRecord {
  id: string;
  assetTag: string;
  name: string;
  nameBn?: string | null;
  categoryId?: string;
  category?: { id?: string; name?: string } | null;
  categoryName?: string;
  locationRoomId?: string | null;
  locationRoomName?: string | null;
  locationDescription?: string | null;
  custodianUserId?: string | null;
  department?: string | null;
  serialNumber?: string | null;
  supplier?: string | null;
  purchaseDate?: string;
  purchaseCostMinorUnits?: string | number;
  salvageValueMinorUnits?: string | number;
  currentBookValueMinorUnits?: string | number;
  accumulatedDepreciationMinorUnits?: string | number;
  depreciationMethod?: DepreciationMethodValue;
  usefulLifeMonths?: number;
  warrantyExpiryDate?: string | null;
  insuranceExpiryDate?: string | null;
  status: string;
}

export interface TransferRecord {
  id: string;
  assetId?: string;
  assignedAt?: string;
  createdAt?: string;
  fromCustodianUserId?: string | null;
  toCustodianUserId?: string | null;
  fromCustodianName?: string | null;
  toCustodianName?: string | null;
  fromRoomId?: string | null;
  toRoomId?: string | null;
  fromRoomName?: string | null;
  toRoomName?: string | null;
  fromLocationDescription?: string | null;
  toLocationDescription?: string | null;
  fromLocation?: string | null;
  toLocation?: string | null;
  reason?: string | null;
  authorizedById?: string;
  authorizedByName?: string | null;
}

export interface MaintenanceRequest {
  id: string;
  assetId: string;
  assetTag?: string;
  assetName?: string;
  requestNumber: string;
  title: string;
  description: string;
  priority: MaintenancePriorityValue;
  status: MaintenanceStatusValue;
  assignedTechnician?: string | null;
  scheduledDate?: string | null;
  completedDate?: string | null;
  costPartsMinorUnits: string | number;
  costLaborMinorUnits: string | number;
  totalCostMinorUnits: string | number;
  resolutionNotes?: string | null;
  createdAt: string;
}

export interface PreventiveSchedule {
  id: string;
  assetId?: string | null;
  categoryId?: string | null;
  title: string;
  frequencyDays: number;
  nextDueDate?: string;
  lastPerformedDate?: string | null;
  assetTag?: string;
  assetName?: string;
  categoryName?: string;
}

export interface RoomBookingRecord {
  id: string;
  roomId: string;
  roomName?: string;
  room?: { name?: string };
  bookingReference?: string;
  purpose: string;
  startTime: string;
  endTime: string;
  status: string;
  attendeesCount?: number | null;
  rejectionReason?: string | null;
}

export interface TimetableRoomOption {
  id: string;
  name: string;
  code: string;
  capacity?: number;
  roomType?: string;
  building?: string | null;
  floor?: string | null;
}

export interface StaffOption {
  id: string;
  userId?: string | null;
  employeeId?: string;
  fullName?: string;
  name?: string;
  designation?: string;
  metadata?: { fullName?: string } | null;
}

export interface AssetDisposalRecord {
  id: string;
  assetId: string;
  assetTag?: string;
  assetName?: string;
  requestedById: string;
  disposalMethod: DisposalMethodValue;
  proceedsMinorUnits: string | number;
  reason: string;
  status: string;
  createdAt: string;
}

export interface DepreciationEntryRecord {
  id: string;
  periodDate: string;
  depreciationAmountMinorUnits: string | number;
  bookValueAfterMinorUnits: string | number;
  journalEntryId?: string | null;
  calculatedAt: string;
}

export interface DepreciationRunSummary {
  periodDate: string;
  totalAssetsProcessed: number;
  totalDepreciationAmountMinorUnits: string;
}

export interface VerificationSessionRecord {
  id: string;
  sessionCode: string;
  title: string;
  startDate: string;
  endDate?: string | null;
  status: string;
  totalExpected?: number;
  totalScanned?: number;
  matchedCount?: number;
  discrepanciesCount?: number;
}

export interface VerificationDiscrepancyItem {
  id: string;
  assetTag?: string;
  assetName?: string;
  condition: string;
  discrepancyStatus: string;
  notes?: string | null;
}

export interface DiscrepancyReport {
  session: VerificationSessionRecord;
  missingAssets: VerificationDiscrepancyItem[];
  misplacedAssets: VerificationDiscrepancyItem[];
  damagedAssets: VerificationDiscrepancyItem[];
}

export interface ExpiringAlerts {
  warrantyExpiring: AssetRecord[];
  insuranceExpiring: AssetRecord[];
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
  if (Array.isArray(res)) return { items: res as T[], total: res.length };
  if (res && typeof res === 'object') {
    const obj = res as Record<string, unknown>;
    const items = Array.isArray(obj.data)
      ? (obj.data as T[])
      : Array.isArray(obj.items)
        ? (obj.items as T[])
        : [];
    const total = typeof obj.total === 'number' ? obj.total : items.length;
    return { items, total };
  }
  return { items: [], total: 0 };
}

export function toMinorUnitsNumber(val: string | number | undefined | null): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (typeof val === 'string') {
    const parsed = Number(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatBdt(minor: string | number | undefined | null): string {
  const safe = toMinorUnitsNumber(minor);
  return `৳ ${(safe / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors';

export const OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors';
