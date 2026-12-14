/**
 * Platform Base Domain & Host Routing Configuration
 *
 * Env-driven multi-tenant routing:
 * - NEXT_PUBLIC_PLATFORM_DOMAIN: Main platform & marketing host (default: education.softdhara.com)
 * - NEXT_PUBLIC_TENANT_BASE_DOMAIN: Root domain for institution subdomains (default: softdhara.com)
 *   so an institution with slug "al-noor" runs at "al-noor.softdhara.com"
 * - NEXT_PUBLIC_BASE_DOMAINS: Optional extra comma-separated marketing hosts
 */

export function getPlatformDomain(): string {
  return (process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || 'education.softdhara.com')
    .trim()
    .toLowerCase();
}

export function getTenantBaseDomain(): string {
  return (process.env.NEXT_PUBLIC_TENANT_BASE_DOMAIN || 'softdhara.com').trim().toLowerCase();
}

export function getPlatformOrigin(isLocalhost = false, port = ':3000'): string {
  if (isLocalhost) {
    return `http://localhost${port}`;
  }
  return `https://${getPlatformDomain()}`;
}

export function getTenantHost(slug: string, isLocalhost = false, port = ''): string {
  const cleanSlug = slug.trim().toLowerCase();
  if (isLocalhost) {
    return `${cleanSlug}.localhost${port}`;
  }
  return `${cleanSlug}.${getTenantBaseDomain()}`;
}

export function getTenantOrigin(slug: string, isLocalhost = false, port = ''): string {
  const protocol = isLocalhost ? 'http' : 'https';
  return `${protocol}://${getTenantHost(slug, isLocalhost, port)}`;
}

export function getBaseDomains(): string[] {
  const platformDomain = getPlatformDomain();
  const extra = process.env.NEXT_PUBLIC_BASE_DOMAINS
    ? process.env.NEXT_PUBLIC_BASE_DOMAINS.split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
    : [];

  return Array.from(
    new Set(['localhost', '127.0.0.1', platformDomain, `www.${platformDomain}`, ...extra]),
  );
}

export const PLATFORM_DOMAIN = getPlatformDomain();
export const TENANT_BASE_DOMAIN = getTenantBaseDomain();
export const BASE_DOMAINS: string[] = getBaseDomains();

export interface HostInfo {
  hostName: string;
  hostType: 'marketing' | 'tenant';
  subdomain?: string;
  isKnown: boolean;
}

/**
 * Parses and verifies the request Host header.
 *
 * Rules:
 * 1. Platform host (e.g. `education.softdhara.com`) and `localhost`/`127.0.0.1` -> marketing & Super Admin
 * 2. In development:
 *    - `<subdomain>.localhost:3000` -> tenant
 * 3. In production:
 *    - `<subdomain>.<TENANT_BASE_DOMAIN>` (e.g. `al-noor.softdhara.com`) -> tenant
 *    - Platform host itself (`education.softdhara.com`) is matched first in step 1 -> marketing
 * 4. Unknown/unrecognized hosts -> safe 404
 */
export function parseHost(rawHost: string | null): HostInfo {
  const host = (rawHost || 'localhost:3000').toLowerCase().trim();
  const hostName = host.split(':')[0] || 'localhost';

  const baseDomains = getBaseDomains();
  const tenantBaseDomain = getTenantBaseDomain();

  // 1. Check direct platform/marketing host allowlist (includes education.softdhara.com)
  if (baseDomains.includes(hostName)) {
    return { hostName, hostType: 'marketing', isKnown: true };
  }

  // 2. Development tenant subdomain: e.g. "dhanmondi.localhost"
  if (hostName.endsWith('.localhost')) {
    const subdomain = hostName.slice(0, -'.localhost'.length);
    if (subdomain && !subdomain.includes('.')) {
      return { hostName, hostType: 'tenant', subdomain, isKnown: true };
    }
  }

  // 3. Production tenant subdomain: e.g. "al-noor.softdhara.com"
  const tenantSuffix = `.${tenantBaseDomain}`;
  if (hostName.endsWith(tenantSuffix)) {
    const subdomain = hostName.slice(0, -tenantSuffix.length);
    if (subdomain && subdomain !== 'www' && !subdomain.includes('.')) {
      return { hostName, hostType: 'tenant', subdomain, isKnown: true };
    }
  }

  // 4. Unrecognized host -> safe 404
  return { hostName, hostType: 'tenant', isKnown: false };
}
