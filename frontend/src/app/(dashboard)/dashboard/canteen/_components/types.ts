export type CanteenTab = 'menu' | 'wallets' | 'pos' | 'register';

export type CanteenCategoryValue =
  'SNACK' | 'MEAL' | 'BEVERAGE' | 'BAKERY' | 'FRUIT' | 'DESSERT' | 'OTHER';

export interface MenuItem {
  id: string;
  code: string;
  name: string;
  nameBn?: string | null;
  category?: CanteenCategoryValue | string;
  priceMinorUnits?: number | string;
  costMinorUnits?: number | string;
  isAvailable?: boolean;
  isVegetarian?: boolean;
}

export interface StudentOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
}

export interface WalletSummary {
  id?: string;
  walletId?: string;
  studentId: string;
  studentName?: string;
  balanceMinorUnits?: number | string;
  currentBalanceMinorUnits?: number | string;
  dailySpendingLimitMinorUnits?: number | string | null;
  todaySpentMinorUnits?: number | string;
  remainingDailyLimitMinorUnits?: number | string | null;
  status?: string;
  restrictedItemCategories?: string[];
  restrictedAllergens?: string[];
}

export interface CanteenSaleItem {
  id?: string;
  menuItemId: string;
  itemName: string;
  quantity: number;
  unitPriceMinorUnits?: number | string;
  totalPriceMinorUnits?: number | string;
}

export interface CanteenSale {
  id: string;
  receiptNumber: string;
  paymentMethod: string;
  subtotalMinorUnits?: number | string;
  discountMinorUnits?: number | string;
  totalAmountMinorUnits?: number | string;
  status: string;
  hasConflict?: boolean;
  createdAt?: string;
  student?: { id?: string; nameEn?: string; nameBn?: string; studentCode?: string } | null;
  items?: CanteenSaleItem[];
}

export interface DailyRegister {
  id: string;
  status: string;
  openingCashMinorUnits?: number | string;
  expectedCashMinorUnits?: number | string;
  closingCashActualMinorUnits?: number | string | null;
  totalCashSalesMinorUnits?: number | string;
  totalWalletSalesMinorUnits?: number | string;
  totalRefundsMinorUnits?: number | string;
  netRevenueMinorUnits?: number | string;
  cashDiscrepancyMinorUnits?: number | string | null;
  totalSalesCount?: number;
  openedAt?: string;
  closedAt?: string | null;
  _count?: { sales?: number };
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

export function resolveWalletId(wallet: WalletSummary | null | undefined): string {
  if (!wallet) return '';
  return wallet.walletId || wallet.id || '';
}
