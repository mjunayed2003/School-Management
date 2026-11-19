import type {
  InventoryItemCategory,
  InventoryPurchaseStatus,
  InventoryTransactionType,
} from '@prisma/client';

export type { InventoryItemCategory, InventoryPurchaseStatus, InventoryTransactionType };

export interface LowStockAlertItem {
  itemId: string;
  sku: string;
  name: string;
  unit: string;
  reorderThreshold: number;
  totalQuantityOnHand: number;
  storesWithStock: Array<{
    storeId: string;
    storeName: string;
    quantityOnHand: number;
  }>;
}
