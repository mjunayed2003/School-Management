export type InstitutionType = 'SCHOOL' | 'MADRASA' | 'COLLEGE' | 'POLYTECHNIC' | 'KG';
export type PlanTier = 'BASIC' | 'STANDARD' | 'PREMIUM';
export type TenantDisplayStatus = 'ACTIVE' | 'SUSPENDED';

export interface TenantRow {
  id: string;
  nameBn: string;
  nameEn: string;
  institutionType: InstitutionType;
  plan: PlanTier;
  subdomain: string;
  status: TenantDisplayStatus;
  studentsCount: number;
  createdAt: string;
}

export interface RawTenantItem {
  id: string;
  nameBn?: string | null;
  nameEn?: string | null;
  name?: string | null;
  institutionType?: string | null;
  plan?: string | null;
  subdomain?: string | null;
  slug?: string | null;
  status?: string | null;
  createdAt?: string | null;
  _count?: {
    users?: number;
  };
}

export interface PlatformTenantsListResponse {
  items?: RawTenantItem[];
  pagination?: {
    total?: number;
  };
}

export interface PlatformTenantsInitialData {
  hydratedFromServer: boolean;
  tenants: TenantRow[];
  tenantsSignature: string;
}

const VALID_TYPES: ReadonlySet<string> = new Set([
  'SCHOOL',
  'MADRASA',
  'COLLEGE',
  'POLYTECHNIC',
  'KG',
]);

const VALID_PLANS: ReadonlySet<string> = new Set(['BASIC', 'STANDARD', 'PREMIUM']);

export const INSTITUTION_TYPE_LABELS: Record<InstitutionType, string> = {
  SCHOOL: 'স্কুল',
  MADRASA: 'মাদ্রাসা',
  COLLEGE: 'কলেজ',
  POLYTECHNIC: 'পলিটেকনিক',
  KG: 'কিন্ডারগার্টেন',
};

export function mapRawTenantsToRows(rawList: RawTenantItem[]): TenantRow[] {
  return rawList.map((t) => {
    const type =
      t.institutionType && VALID_TYPES.has(t.institutionType)
        ? (t.institutionType as InstitutionType)
        : 'SCHOOL';
    const plan = t.plan && VALID_PLANS.has(t.plan) ? (t.plan as PlanTier) : 'STANDARD';

    return {
      id: t.id,
      nameBn: t.nameBn || t.name || 'শিক্ষাপ্রতিষ্ঠান',
      nameEn: t.nameEn || t.name || 'Institution',
      institutionType: type,
      plan,
      subdomain: t.subdomain || t.slug || 'unknown',
      status: t.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
      studentsCount: t._count?.users ?? 0,
      createdAt: t.createdAt || new Date().toISOString(),
    };
  });
}

export function buildDataSignature(items: unknown[]): string {
  try {
    return JSON.stringify(items);
  } catch {
    return `${Date.now()}-${items.length}`;
  }
}
