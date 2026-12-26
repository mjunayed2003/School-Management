export type CmsTab = 'templates' | 'pages' | 'news' | 'gallery' | 'directory' | 'settings';

export type CmsContentStatusValue = 'DRAFT' | 'PENDING_APPROVAL' | 'PUBLISHED' | 'ARCHIVED';

export interface CmsPageItem {
  id: string;
  slug: string;
  title: string;
  titleBn?: string | null;
  content?: string;
  excerpt?: string | null;
  status?: CmsContentStatusValue | string;
  isNavMenu?: boolean;
  version?: number;
  updatedAt?: string;
}

export interface CmsPageVersionItem {
  id: string;
  versionNumber: number;
  title: string;
  changeSummary?: string | null;
  createdAt: string;
}

export interface CmsNewsItem {
  id: string;
  slug?: string;
  title: string;
  titleBn?: string | null;
  summary?: string;
  content?: string;
  category?: string;
  status?: CmsContentStatusValue | string;
  publishedAt?: string | null;
}

export interface CmsGalleryItem {
  id: string;
  albumId: string;
  caption?: string | null;
  mediaUrl: string;
  thumbnailUrl?: string | null;
  mediaType?: 'IMAGE' | 'VIDEO';
}

export interface CmsAlbumItem {
  id: string;
  title: string;
  titleBn?: string | null;
  description?: string | null;
  status?: string;
  items?: CmsGalleryItem[];
}

export interface CmsStaffProfileItem {
  id: string;
  name: string;
  nameBn?: string | null;
  designation: string;
  designationBn?: string | null;
  department?: string | null;
  photoUrl?: string | null;
  bio?: string | null;
  isPublic: boolean;
  orderIndex?: number;
  status?: string;
}

export interface CmsAdmissionInfo {
  id?: string;
  academicSession: string;
  headline: string;
  headlineBn?: string | null;
  guidelines: string;
  eligibilityCriteria: string;
  feeStructureOverview?: string | null;
  applyUrl?: string;
  isAdmissionOpen: boolean;
  status?: string;
}

export interface CmsContactInfo {
  phone: string;
  alternatePhone?: string | null;
  email: string;
  address: string;
  addressBn?: string | null;
  officeHours?: string | null;
  mapEmbedUrl?: string | null;
  socialLinks?: {
    facebook?: string | null;
    whatsapp?: string | null;
    youtube?: string | null;
    website?: string | null;
  } | null;
}

export interface CmsDomainItem {
  id: string;
  domain: string;
  verificationToken?: string;
  verificationStatus?: string;
  status?: string;
  isActive?: boolean;
  sslStatus?: string;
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

export function toSlug(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const INPUT_CLASS =
  'w-full px-3 py-2 rounded-none border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:border-[#2E7D32]';

export const PRIMARY_BTN_CLASS =
  'px-4 py-2 rounded-none bg-[#2E7D32] hover:bg-[#256828] text-white text-xs font-semibold disabled:opacity-50 cursor-pointer transition-colors';

export const OUTLINE_BTN_CLASS =
  'px-4 py-2 rounded-none border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 disabled:opacity-50 cursor-pointer transition-colors';

export const DANGER_BTN_CLASS =
  'px-2.5 py-1 rounded-none border border-rose-300 bg-white hover:bg-rose-50 text-rose-700 text-[11px] font-semibold disabled:opacity-50 cursor-pointer transition-colors';
