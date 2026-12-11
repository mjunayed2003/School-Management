export type LibraryTab = 'catalog' | 'members' | 'circulation' | 'rules';

export type CopyStatusValue =
  'AVAILABLE' | 'ISSUED' | 'RESERVED' | 'DAMAGED' | 'LOST' | 'UNDER_MAINTENANCE';

export type CopyConditionValue = 'NEW' | 'GOOD' | 'FAIR' | 'POOR' | 'DAMAGED';

export interface LibraryCategory {
  id: string;
  name: string;
  code: string;
  description?: string | null;
}

export interface LibraryCopy {
  id: string;
  barcode: string;
  status: CopyStatusValue | string;
  condition?: CopyConditionValue | string;
  damageNotes?: string | null;
}

export interface LibraryBook {
  id: string;
  title: string;
  titleBn?: string | null;
  titleAr?: string | null;
  author?: string;
  publisher?: string | null;
  isbn?: string | null;
  language?: 'BANGLA' | 'ENGLISH' | 'ARABIC' | 'OTHER' | string;
  category?: { id?: string; name?: string; code?: string } | null;
  callNumber?: string | null;
  shelfLocation?: string | null;
  price?: number | string;
  priceMinorUnits?: number | string;
  totalCopies?: number;
  availableCopies?: number;
  copies?: LibraryCopy[];
  _count?: { copies?: number };
}

export interface LibraryMember {
  id: string;
  memberType: 'STUDENT' | 'STAFF' | 'EXTERNAL' | string;
  cardNumber?: string;
  status?: string;
  maxBooksAllowed?: number;
  issueDurationDays?: number;
  issuedBooksCount?: number;
  student?: { id?: string; nameEn?: string; nameBn?: string; studentCode?: string } | null;
  teacher?: { id?: string; nameEn?: string; nameBn?: string; designation?: string } | null;
}

export interface LibraryIssue {
  id: string;
  status: string;
  issuedAt?: string;
  dueDate?: string;
  returnedAt?: string | null;
  renewalCount?: number;
  fineAmount?: number | string;
  fineMinorUnits?: number | string;
  lostDamageCharge?: number | string;
  lostDamageChargeMinorUnits?: number | string;
  finePaid?: boolean;
  fineWaived?: boolean;
  remarks?: string | null;
  book?: { id?: string; title?: string; titleBn?: string | null; author?: string } | null;
  copy?: { id?: string; barcode?: string; book?: { title?: string } } | null;
  member?: {
    id?: string;
    cardNumber?: string;
    student?: { id?: string; nameEn?: string; nameBn?: string; studentCode?: string } | null;
    teacher?: { id?: string; nameEn?: string; nameBn?: string } | null;
  } | null;
}

export interface StockTakingReport {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  issuedCopies: number;
  damagedCopies: number;
  lostCopies: number;
  overdueIssuesCount: number;
  totalPendingFinesMinorUnits: number | string;
  copiesByCategory: Array<{ categoryName: string; count: number }>;
}

export interface PersonOption {
  id: string;
  nameEn?: string;
  nameBn?: string;
  studentCode?: string;
  designation?: string;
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

export function getMemberDisplayName(
  member: LibraryIssue['member'] | LibraryMember | null | undefined,
): string {
  if (!member) return '-';
  return (
    member.student?.nameEn ||
    member.student?.nameBn ||
    member.teacher?.nameEn ||
    member.teacher?.nameBn ||
    member.cardNumber ||
    '-'
  );
}
