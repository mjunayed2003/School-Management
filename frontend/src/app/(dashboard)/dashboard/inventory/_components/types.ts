export type InventoryTab = 'catalog' | 'stock' | 'procurement' | 'alerts';

export type InventoryCategoryValue =
  | 'OFFICE_SUPPLIES'
  | 'SCIENCE_LAB'
  | 'SPORTS'
  | 'CANTEEN_RAW'
  | 'MAINTENANCE'
  | 'UNIFORM'
  | 'OTHER';

export interface InventoryStore {
  id: string;
  code: string;
  name: string;
  location?: string | null;
  isActive?: boolean;
  _count?: { stocks?: number };
}

export interface InventoryStoreStock {
  id?: string;
  storeId: string;
  quantityOnHand: number;
  store?: { id?: string; name?: string; code?: string };
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  nameBn?: string | null;
  category?: InventoryCategoryValue | string;
  unit?: string;
  unitCostMinorUnits?: number | string;
  reorderThreshold?: number;
  currentStock?: number;
  storeStocks?: InventoryStoreStock[];
}

export interface InventorySupplier {
  id: string;
  code: string;
  name: string;
  contactPerson?: string | null;
  phone?: string;
  email?: string | null;
  address?: string | null;
  isActive?: boolean;
}

export interface StockTransaction {
  id: string;
  type?: string;
  transactionType?: string;
  quantity: number;
  balanceAfter?: number;
  unitCostMinorUnits?: number | string | null;
  recipientName?: string | null;
  reason?: string | null;
  createdAt?: string;
  store?: { id?: string; name?: string; code?: string };
  item?: { id?: string; name?: string; sku?: string; unit?: string };
}

export interface LowStockAlert {
  itemId?: string;
  id?: string;
  sku?: string;
  name?: string;
  itemName?: string;
  unit?: string;
  totalQuantityOnHand?: number;
  currentStock?: number;
  reorderThreshold?: number;
  storesWithStock?: Array<{
    storeId: string;
    storeName: string;
    quantityOnHand: number;
  }>;
}

export interface PurchaseRequestItem {
  id?: string;
  itemId: string;
  quantity: number;
  estimatedUnitCostMinorUnits: number | string;
  totalCostMinorUnits?: number | string;
  item?: { id?: string; name?: string; sku?: string; unit?: string };
}

export interface PurchaseRequest {
  id: string;
  requestNumber: string;
  status: string;
  totalEstimatedCostMinorUnits: number | string;
  rejectionReason?: string | null;
  createdAt?: string;
  supplier?: { id?: string; name?: string; code?: string } | null;
  items?: PurchaseRequestItem[];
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

export function computeItemStock(item: InventoryItem): number {
  if (typeof item.currentStock === 'number') return item.currentStock;
  if (Array.isArray(item.storeStocks)) {
    return item.storeStocks.reduce((sum, s) => sum + (s.quantityOnHand ?? 0), 0);
  }
  return 0;
}
