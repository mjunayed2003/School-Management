import { CmsContentStatus, CmsMediaType, CustomDomainStatus } from '@prisma/client';

export { CmsContentStatus, CustomDomainStatus, CmsMediaType };

export interface PublicSiteMetadata {
  tenantId: string;
  name: string;
  nameBn: string;
  nameEn: string;
  subdomain: string;
  institutionType: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  contact: {
    phone: string | null;
    email: string | null;
    address: string | null;
    addressBn: string | null;
    officeHours: string | null;
    mapEmbedUrl: string | null;
    socialLinks: Record<string, unknown> | null;
  } | null;
  navigationPages: Array<{
    slug: string;
    title: string;
    titleBn: string | null;
    orderIndex: number;
  }>;
  isAdmissionOpen: boolean;
}

export interface PublicPageDetail {
  slug: string;
  title: string;
  titleBn: string | null;
  content: string;
  excerpt: string | null;
  featuredImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: Date;
}

export interface PublicNewsItem {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  summary: string;
  content?: string;
  featuredImage: string | null;
  category: string;
  publishedAt: Date | null;
  viewCount: number;
}

export interface PublicNoticeItem {
  id: string;
  title: string;
  body: string;
  isRichText: boolean;
  publishedAt: Date | null;
  isPinned: boolean;
  attachments: Array<{
    fileName: string;
    fileSize: number;
    mimeType: string;
    storageKey: string;
  }>;
}

export interface PublicStaffItem {
  id: string;
  name: string;
  nameBn: string | null;
  designation: string;
  designationBn: string | null;
  department: string | null;
  photoUrl: string | null;
  bio: string | null;
}

export interface PublicGalleryAlbumItem {
  id: string;
  title: string;
  titleBn: string | null;
  description: string | null;
  coverImage: string | null;
  itemsCount: number;
  items?: Array<{
    id: string;
    caption: string | null;
    captionBn: string | null;
    mediaUrl: string;
    thumbnailUrl: string | null;
    mediaType: string;
  }>;
}

export interface PublicAdmissionDetails {
  academicSession: string;
  headline: string;
  headlineBn: string | null;
  guidelines: string;
  eligibilityCriteria: string;
  importantDates: Array<{
    event: string;
    date: string;
    note?: string;
  }>;
  feeStructureOverview: string | null;
  applyUrl: string;
  isAdmissionOpen: boolean;
}

export interface ImageVariantUrls {
  thumbnail: string;
  medium: string;
  large: string;
  original: string;
}
