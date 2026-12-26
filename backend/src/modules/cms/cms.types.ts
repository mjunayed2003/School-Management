import { CmsContentStatus, CmsMediaType, CustomDomainStatus } from '@prisma/client';
import type { CmsTemplateKey } from './cms-templates.catalog.js';

export { CmsContentStatus, CustomDomainStatus, CmsMediaType };

export interface CmsStatItem {
  labelEn: string;
  labelBn: string | null;
  value: string;
}

export interface CmsSectionVisibility {
  notices: boolean;
  news: boolean;
  gallery: boolean;
  staff: boolean;
  admissions: boolean;
  principalMessage: boolean;
  stats: boolean;
  portals: boolean;
}

export interface CmsHeroSlide {
  imageUrl: string;
  captionEn: string | null;
  captionBn: string | null;
}

export interface CmsSiteConfigPayload {
  templateKey: CmsTemplateKey;
  primaryColor: string;
  accentColor: string;
  taglineEn: string | null;
  taglineBn: string | null;
  heroTitleEn: string | null;
  heroTitleBn: string | null;
  heroSubtitleEn: string | null;
  heroSubtitleBn: string | null;
  heroBannerUrl: string | null;
  heroSlides: CmsHeroSlide[];
  establishedYear: string | null;
  eiinNumber: string | null;
  schoolCode: string | null;
  collegeCode: string | null;
  chairmanNameEn: string | null;
  chairmanNameBn: string | null;
  chairmanTitleEn: string | null;
  chairmanTitleBn: string | null;
  chairmanPhotoUrl: string | null;
  chairmanMessageEn: string | null;
  chairmanMessageBn: string | null;
  principalNameEn: string | null;
  principalNameBn: string | null;
  principalTitleEn: string | null;
  principalTitleBn: string | null;
  principalPhotoUrl: string | null;
  principalMessageEn: string | null;
  principalMessageBn: string | null;
  aboutBodyEn: string | null;
  aboutBodyBn: string | null;
  aboutImageUrl: string | null;
  stats: CmsStatItem[];
  sectionVisibility: CmsSectionVisibility;
}

export interface PublicSiteMetadata {
  tenantId: string;
  name: string;
  nameBn: string;
  nameEn: string;
  nameAr: string | null;
  subdomain: string;
  institutionType: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  siteConfig: CmsSiteConfigPayload;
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
