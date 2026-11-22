/**
 * Platform Base Domain & Host Routing Configuration
 * Determines whether a request is routed to the platform marketing site
 * or a tenant-scoped public/portal site.
 */

export const BASE_DOMAINS: string[] = [
  'localhost',
  '127.0.0.1',
  'smartcampus.com.bd',
  'www.smartcampus.com.bd',
  ...(process.env.NEXT_PUBLIC_BASE_DOMAINS
    ? process.env.NEXT_PUBLIC_BASE_DOMAINS.split(',').map((d) => d.trim().toLowerCase())
    : []),
];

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
 * 1. Base domain (and www) serves the platform marketing site (marketing).
 * 2. In development:
 *    - `localhost:3000` / `127.0.0.1:3000` -> marketing
 *    - `<subdomain>.localhost:3000` -> tenant
 * 3. In production:
 *    - `smartcampus.com.bd` / `www.smartcampus.com.bd` -> marketing
 *    - `<subdomain>.smartcampus.com.bd` -> tenant
 *    - Verified custom domains -> tenant
 * 4. Unknown/unrecognized hosts -> safe 404
 */
export function parseHost(rawHost: string | null): HostInfo {
  const host = (rawHost || 'localhost:3000').toLowerCase().trim();
  const hostName = host.split(':')[0] || 'localhost'; // Strip port and ensure non-empty string

  // 1. Check direct base domain allowlist
  if (BASE_DOMAINS.includes(hostName)) {
    return { hostName, hostType: 'marketing', isKnown: true };
  }

  // 2. Development tenant subdomain: e.g. "dhanmondi.localhost"
  if (hostName.endsWith('.localhost')) {
    const subdomain = hostName.slice(0, -'.localhost'.length);
    if (subdomain && !subdomain.includes('.')) {
      return { hostName, hostType: 'tenant', subdomain, isKnown: true };
    }
  }

  // 3. Production tenant subdomain: e.g. "dhanmondi.smartcampus.com.bd"
  if (hostName.endsWith('.smartcampus.com.bd')) {
    const subdomain = hostName.slice(0, -'.smartcampus.com.bd'.length);
    if (subdomain && subdomain !== 'www' && !subdomain.includes('.')) {
      return { hostName, hostType: 'tenant', subdomain, isKnown: true };
    }
  }

  // 4. Configured custom domains or fallback in dev
  const isDev = process.env.NODE_ENV === 'development';
  if (isDev && (hostName === 'localhost' || hostName === '127.0.0.1')) {
    return { hostName, hostType: 'marketing', isKnown: true };
  }

  // Unrecognized host
  return { hostName, hostType: 'tenant', isKnown: false };
}
