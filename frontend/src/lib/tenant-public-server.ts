import { cache } from 'react';
import { headers } from 'next/headers';
import { getServerApiBaseUrl } from './api-url';
import { getDefaultCmsSiteConfig, resolveCmsSiteConfig, type CmsSiteConfig } from './cms-templates';
import { getPlatformOrigin } from './host-config';

export interface TenantPublicSite {
  tenantId: string | null;
  name: string;
  nameBn: string;
  nameEn: string;
  nameAr?: string | null;
  subdomain: string;
  institutionType: string;
  logoUrl: string | null;
  primaryColor?: string;
  siteConfig?: CmsSiteConfig;
  isAdmissionOpen: boolean;
  contact: {
    phone: string | null;
    email: string | null;
    address: string | null;
    addressBn: string | null;
    officeHours: string | null;
    socialLinks?: {
      facebook?: string | null;
      whatsapp?: string | null;
      youtube?: string | null;
      website?: string | null;
    } | null;
  } | null;
  navigationPages: Array<{
    slug: string;
    title: string;
    titleBn: string | null;
    orderIndex: number;
  }>;
}

export interface TenantPublicNotice {
  id: string;
  title: string;
  body: string;
  publishedAt: string | null;
  isPinned: boolean;
}

export interface TenantPublicNews {
  id: string;
  slug: string;
  title: string;
  titleBn: string | null;
  summary: string;
  category: string;
  publishedAt: string | null;
}

export interface TenantPublicGalleryPhoto {
  id: string;
  caption: string | null;
  captionBn: string | null;
  mediaUrl: string;
  thumbnailUrl: string | null;
}

export interface TenantPublicHomeData {
  hydratedFromServer: boolean;
  site: TenantPublicSite;
  notices: TenantPublicNotice[];
  news: TenantPublicNews[];
  galleryPhotos?: TenantPublicGalleryPhoto[];
  staffCount: number;
}

export type TenantLookupStatus = 'marketing' | 'found' | 'not_found' | 'unreachable';

export interface TenantPublicSiteLookup {
  status: TenantLookupStatus;
  subdomain: string;
  requestedHost: string;
  platformOrigin: string;
  site: TenantPublicSite | null;
}

function formatSubdomainDisplayName(subdomain: string): string {
  if (!subdomain) return 'Smart Education Institution';
  return subdomain
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function buildFallbackSite(subdomain: string): TenantPublicSite {
  const formatted = formatSubdomainDisplayName(subdomain);
  return {
    tenantId: null,
    name: formatted,
    nameBn: subdomain ? `${formatted}` : 'স্মার্ট এডুকেশন পোর্টাল',
    nameEn: formatted,
    nameAr: null,
    subdomain,
    institutionType: 'SCHOOL',
    logoUrl: null,
    primaryColor: '#2E7D32',
    siteConfig: getDefaultCmsSiteConfig('modern-campus'),
    isAdmissionOpen: true,
    contact: null,
    navigationPages: [],
  };
}

function resolvePlatformOriginFromHost(hostHeader: string | null): string {
  const clean = (hostHeader || '').toLowerCase().trim();
  const hostWithoutPort = clean.split(':')[0] || '';
  const portPart = clean.includes(':') ? `:${clean.split(':')[1]}` : ':3000';
  const isLocal =
    hostWithoutPort === 'localhost' ||
    hostWithoutPort === '127.0.0.1' ||
    hostWithoutPort.endsWith('.localhost');
  return getPlatformOrigin(isLocal, portPart);
}

interface FetchPublicResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

async function fetchPublicJsonWithStatus<T>(
  path: string,
  tenantHost: string | null,
): Promise<FetchPublicResult<T>> {
  if (!tenantHost) {
    return { ok: false, status: 0, data: null };
  }

  const baseUrl = getServerApiBaseUrl();
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'X-Forwarded-Host': tenantHost,
      },
      cache: 'no-store',
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    return { ok: true, status: res.status, data: (await res.json()) as T };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

async function fetchPublicJson<T>(path: string, tenantHost: string | null): Promise<T | null> {
  const res = await fetchPublicJsonWithStatus<T>(path, tenantHost);
  return res.data;
}

async function resolveTenantHostContext(): Promise<{
  hostHeader: string | null;
  subdomain: string;
  hostType: string;
}> {
  try {
    const headerStore = await headers();
    const hostHeader =
      headerStore.get('x-tenant-host') ||
      headerStore.get('x-forwarded-host') ||
      headerStore.get('host');
    const subdomain = headerStore.get('x-tenant-subdomain') || '';
    const hostType = headerStore.get('x-host-type') || 'marketing';
    return { hostHeader, subdomain, hostType };
  } catch {
    return { hostHeader: null, subdomain: '', hostType: 'marketing' };
  }
}

/**
 * Verifies whether the current tenant subdomain is registered in the database.
 * Memoized per request with React `cache()` so RootLayout, PublicLayout, and HomePage
 * share a single backend lookup with zero duplicate API calls.
 */
export const fetchTenantPublicSiteLookup = cache(async (): Promise<TenantPublicSiteLookup> => {
  const { hostHeader, subdomain, hostType } = await resolveTenantHostContext();
  const platformOrigin = resolvePlatformOriginFromHost(hostHeader);

  if (hostType !== 'tenant') {
    return {
      status: 'marketing',
      subdomain: '',
      requestedHost: hostHeader || '',
      platformOrigin,
      site: null,
    };
  }

  const fallback = buildFallbackSite(subdomain);
  const res = await fetchPublicJsonWithStatus<Partial<TenantPublicSite>>(
    '/cms/public/site',
    hostHeader,
  );

  if (res.ok && res.data && res.data.tenantId) {
    const resolvedConfig = resolveCmsSiteConfig(res.data.siteConfig);
    const site: TenantPublicSite = {
      tenantId: res.data.tenantId,
      name: res.data.name || res.data.nameEn || res.data.nameBn || fallback.name,
      nameBn: res.data.nameBn || res.data.name || fallback.nameBn,
      nameEn: res.data.nameEn || res.data.name || fallback.nameEn,
      nameAr: res.data.nameAr ?? null,
      subdomain: res.data.subdomain || fallback.subdomain,
      institutionType: res.data.institutionType || fallback.institutionType,
      logoUrl: res.data.logoUrl ?? null,
      primaryColor: resolvedConfig.primaryColor,
      siteConfig: resolvedConfig,
      isAdmissionOpen: Boolean(res.data.isAdmissionOpen),
      contact: res.data.contact ?? null,
      navigationPages: Array.isArray(res.data.navigationPages) ? res.data.navigationPages : [],
    };
    return {
      status: 'found',
      subdomain: site.subdomain,
      requestedHost: hostHeader || '',
      platformOrigin,
      site,
    };
  }

  if (res.status === 404 || res.status === 400) {
    return {
      status: 'not_found',
      subdomain,
      requestedHost: hostHeader || '',
      platformOrigin,
      site: null,
    };
  }

  return {
    status: 'unreachable',
    subdomain,
    requestedHost: hostHeader || '',
    platformOrigin,
    site: fallback,
  };
});

export async function fetchTenantPublicSiteMetadata(): Promise<TenantPublicSite> {
  const lookup = await fetchTenantPublicSiteLookup();
  if (lookup.site) {
    return lookup.site;
  }
  return buildFallbackSite(lookup.subdomain);
}

export async function fetchTenantPublicHomeData(): Promise<TenantPublicHomeData> {
  const { hostHeader, subdomain, hostType } = await resolveTenantHostContext();
  const lookup = await fetchTenantPublicSiteLookup();
  const fallbackSite = lookup.site ?? buildFallbackSite(subdomain);

  if ((hostType !== 'tenant' && !subdomain) || lookup.status === 'not_found') {
    return {
      hydratedFromServer: false,
      site: fallbackSite,
      notices: [],
      news: [],
      staffCount: 0,
    };
  }

  const [noticesRes, newsRes, staffRes, galleryRes] = await Promise.all([
    fetchPublicJson<TenantPublicNotice[]>('/cms/public/notices', hostHeader),
    fetchPublicJson<TenantPublicNews[]>('/cms/public/news', hostHeader),
    fetchPublicJson<unknown[]>('/cms/public/staff', hostHeader),
    fetchPublicJson<
      Array<{
        items?: Array<{
          id: string;
          caption?: string | null;
          captionBn?: string | null;
          mediaUrl: string;
          thumbnailUrl?: string | null;
        }>;
      }>
    >('/cms/public/gallery', hostHeader),
  ]);

  const galleryPhotos: TenantPublicGalleryPhoto[] = Array.isArray(galleryRes)
    ? galleryRes
        .flatMap((album) => (Array.isArray(album.items) ? album.items : []))
        .slice(0, 8)
        .map((item) => ({
          id: item.id,
          caption: item.caption ?? null,
          captionBn: item.captionBn ?? null,
          mediaUrl: item.mediaUrl,
          thumbnailUrl: item.thumbnailUrl ?? null,
        }))
    : [];

  return {
    hydratedFromServer: Boolean(lookup.status === 'found' || noticesRes || newsRes || staffRes),
    site: fallbackSite,
    notices: Array.isArray(noticesRes) ? noticesRes.slice(0, 6) : [],
    news: Array.isArray(newsRes) ? newsRes.slice(0, 4) : [],
    galleryPhotos,
    staffCount: Array.isArray(staffRes) ? staffRes.length : 0,
  };
}
