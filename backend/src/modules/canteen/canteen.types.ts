import type {
  CanteenItemCategory,
  CanteenWalletStatus,
  CanteenLedgerEntryType,
  CanteenPaymentMethod,
  CanteenSaleStatus,
  CanteenRegisterStatus,
} from '@prisma/client';

export type {
  CanteenItemCategory,
  CanteenWalletStatus,
  CanteenLedgerEntryType,
  CanteenPaymentMethod,
  CanteenSaleStatus,
  CanteenRegisterStatus,
};

export interface WalletBalanceSummary {
  walletId: string;
  studentId: string;
  studentName: string;
  status: CanteenWalletStatus;
  currentBalanceMinorUnits: bigint;
  dailySpendingLimitMinorUnits: bigint | null;
  todaySpentMinorUnits: bigint;
  remainingDailyLimitMinorUnits: bigint | null;
  restrictedItemCategories: string[];
  restrictedAllergens: string[];
}

export interface OfflineSaleItem {
  menuItemId: string;
  quantity: number;
  unitPriceMinorUnits: number;
}

export interface OfflineSyncResult {
  syncedCount: number;
  conflictedCount: number;
  processedSaleIds: string[];
}
