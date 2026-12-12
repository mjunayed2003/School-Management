import type {
  AssetStatus,
  DepreciationMethod,
  AssetVerificationStatus,
  AssetCondition,
  AssetDiscrepancy,
  AssetDisposalMethod,
  AssetDisposalStatus,
  MaintenancePriority,
  MaintenanceStatus,
  RoomBookingStatus,
} from '@prisma/client';

export {
  AssetStatus,
  DepreciationMethod,
  AssetVerificationStatus,
  AssetCondition,
  AssetDiscrepancy,
  AssetDisposalMethod,
  AssetDisposalStatus,
  MaintenancePriority,
  MaintenanceStatus,
  RoomBookingStatus,
};

export interface AssetCategorySummary {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  nameBn?: string | null;
  description?: string | null;
  depreciationMethod: DepreciationMethod;
  defaultUsefulLifeMonths: number;
  depreciationRateBasisPoints: number;
  depreciationExpenseAccountId?: string | null;
  accumulatedDepreciationAccountId?: string | null;
  assetAccountId?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssetDetail {
  id: string;
  tenantId: string;
  assetTag: string;
  name: string;
  nameBn?: string | null;
  categoryId: string;
  categoryName?: string;
  purchaseDate: string;
  purchaseCostMinorUnits: string;
  salvageValueMinorUnits: string;
  currentBookValueMinorUnits: string;
  depreciationMethod: DepreciationMethod;
  usefulLifeMonths: number;
  accumulatedDepreciationMinorUnits: string;
  lastDepreciationDate?: string | null;
  locationRoomId?: string | null;
  locationRoomName?: string | null;
  locationDescription?: string | null;
  custodianUserId?: string | null;
  department?: string | null;
  status: AssetStatus;
  serialNumber?: string | null;
  supplier?: string | null;
  warrantyExpiryDate?: string | null;
  insuranceExpiryDate?: string | null;
  invoiceNumber?: string | null;
  qrCodeData?: string | null;
  notes?: string | null;
  documentsCount?: number;
  disposedAt?: string | null;
  disposalProceedsMinorUnits?: string | null;
  disposalReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssetDocumentSummary {
  id: string;
  tenantId: string;
  assetId: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  checksumSha256: string;
  uploadedById: string;
  createdAt: string;
}

export interface AssetTransferRecord {
  id: string;
  tenantId: string;
  assetId: string;
  assignedAt: string;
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
  reason: string;
  authorizedById: string;
  authorizedByName?: string | null;
}

export interface PreventiveScheduleSummary {
  id: string;
  assetId?: string | null;
  categoryId?: string | null;
  title: string;
  frequencyDays: number;
  nextDueDate: string;
  lastPerformedDate?: string | null;
  isActive: boolean;
  assetTag?: string;
  assetName?: string;
  categoryName?: string;
}

export interface VerificationSessionDetail {
  id: string;
  tenantId: string;
  sessionCode: string;
  title: string;
  startDate: string;
  endDate?: string | null;
  status: AssetVerificationStatus;
  conductedById: string;
  notes?: string | null;
  totalExpected?: number;
  totalScanned?: number;
  matchedCount?: number;
  discrepanciesCount?: number;
  createdAt: string;
}

export interface VerificationRecordItem {
  id: string;
  sessionId: string;
  assetId: string;
  assetTag?: string;
  assetName?: string;
  scannedAt: string;
  scannedLocationRoomId?: string | null;
  scannedCustodianUserId?: string | null;
  condition: AssetCondition;
  discrepancyStatus: AssetDiscrepancy;
  notes?: string | null;
}

export interface DepreciationCalculationResult {
  assetId: string;
  assetTag: string;
  periodDate: string;
  depreciationAmountMinorUnits: string;
  bookValueAfterMinorUnits: string;
  isAlreadyProcessed: boolean;
}

export interface AssetDisposalDetail {
  id: string;
  tenantId: string;
  assetId: string;
  assetTag?: string;
  assetName?: string;
  requestedById: string;
  disposalMethod: AssetDisposalMethod;
  proceedsMinorUnits: string;
  reason: string;
  status: AssetDisposalStatus;
  reviewedById?: string | null;
  reviewedAt?: string | null;
  journalEntryId?: string | null;
  createdAt: string;
}

export interface MaintenanceRequestDetail {
  id: string;
  tenantId: string;
  assetId: string;
  assetTag?: string;
  assetName?: string;
  requestNumber: string;
  requestedById: string;
  title: string;
  description: string;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  assignedTechnician?: string | null;
  scheduledDate?: string | null;
  completedDate?: string | null;
  costPartsMinorUnits: string;
  costLaborMinorUnits: string;
  totalCostMinorUnits: string;
  resolutionNotes?: string | null;
  inventoryItemId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoomBookingDetail {
  id: string;
  tenantId: string;
  roomId: string;
  roomName?: string;
  bookingReference: string;
  bookedById: string;
  purpose: string;
  startTime: string;
  endTime: string;
  status: RoomBookingStatus;
  isApprovalRequired: boolean;
  approvedById?: string | null;
  rejectionReason?: string | null;
  attendeesCount?: number | null;
  createdAt: string;
}
