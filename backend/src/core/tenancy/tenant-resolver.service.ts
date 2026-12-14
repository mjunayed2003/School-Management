import { Inject, Injectable, Optional } from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';
import { TenantDbService } from '../database/tenant-db.service.js';
import type { TenantPublicBranding } from './tenant-context.interface.js';

export function getDefaultPlatformDomain(): string {
  return (process.env.PLATFORM_DOMAIN || 'education.softdhara.com').toLowerCase().trim();
}

export function getDefaultTenantBaseDomain(): string {
  return (process.env.TENANT_BASE_DOMAIN || 'softdhara.com').toLowerCase().trim();
}

export function getPlatformPublicOrigin(explicitOrigin?: string): string {
  const configured = explicitOrigin?.trim() || process.env.PLATFORM_FRONTEND_ORIGIN?.trim();
  if (configured) {
    return configured.replace(/\/+$/, '');
  }
  return `https://${getDefaultPlatformDomain()}`;
}

export const DEFAULT_ALLOWED_BASE_DOMAINS = [
  getDefaultTenantBaseDomain(),
  'localhost',
  '127.0.0.1',
];

@Injectable()
export class TenantResolverService {
  private allowedBaseDomains: string[];
  private platformHosts: string[];

  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Optional() @Inject(ConfigService) private readonly config?: ConfigService,
  ) {
    const platformDomain = (this.config?.get('platformDomain') ?? getDefaultPlatformDomain())
      .toLowerCase()
      .trim();
    const tenantBaseDomain = (this.config?.get('tenantBaseDomain') ?? getDefaultTenantBaseDomain())
      .toLowerCase()
      .trim();

    const configuredAllowed = this.config?.get('allowedBaseDomains');
    this.allowedBaseDomains =
      configuredAllowed && configuredAllowed.length > 0
        ? configuredAllowed.map((d) => d.toLowerCase().trim())
        : Array.from(new Set([tenantBaseDomain, 'localhost', '127.0.0.1']));

    this.platformHosts = Array.from(
      new Set([platformDomain, `www.${platformDomain}`, `www.${tenantBaseDomain}`]),
    );
  }

  setAllowedBaseDomains(domains: string[]): void {
    this.allowedBaseDomains = domains.map((d) => d.toLowerCase().trim());
  }

  setPlatformHosts(hosts: string[]): void {
    this.platformHosts = hosts.map((h) => h.toLowerCase().trim());
  }

  getAllowedBaseDomains(): string[] {
    return [...this.allowedBaseDomains];
  }

  isAllowedBaseDomain(hostHeader?: string): boolean {
    if (!hostHeader) return false;
    const cleanHost = hostHeader.split(':')[0]?.toLowerCase().trim() ?? '';
    if (!cleanHost) return false;
    if (this.platformHosts.includes(cleanHost)) {
      return true;
    }
    return this.allowedBaseDomains.some(
      (base) => cleanHost === base || cleanHost.endsWith(`.${base}`),
    );
  }

  /**
   * Resolves the tenant slug from an incoming Host header.
   * Validates that the host belongs to the configured base domain allowlist.
   * The platform host (e.g. "education.softdhara.com") resolves to null (no tenant context).
   * Pre-login host resolution is strictly limited to branding/login screens.
   */
  resolveSlugFromHost(hostHeader?: string): string | null {
    if (!hostHeader) {
      return null;
    }

    // Strip port if present (e.g. "school1.localhost:3000" -> "school1.localhost")
    const cleanHost = hostHeader.split(':')[0]?.toLowerCase().trim() ?? '';
    if (!cleanHost) {
      return null;
    }

    // Platform host (e.g. education.softdhara.com) is the main SaaS platform, not a tenant slug
    if (this.platformHosts.includes(cleanHost)) {
      return null;
    }

    // Check if the host matches an allowed base domain
    const matchingBaseDomain = this.allowedBaseDomains.find(
      (base) => cleanHost === base || cleanHost.endsWith(`.${base}`),
    );

    if (!matchingBaseDomain) {
      throw new Error(
        `Pre-login tenant resolution rejected: Host '${cleanHost}' is not in allowed base domains [${this.allowedBaseDomains.join(', ')}]`,
      );
    }

    if (cleanHost === matchingBaseDomain) {
      return null; // Root apex domain (e.g. main landing page), no subdomain
    }

    // Extract subdomain (e.g. "dhaka-ideal.softdhara.com" -> "dhaka-ideal")
    const suffix = `.${matchingBaseDomain}`;
    if (cleanHost.endsWith(suffix)) {
      const subdomain = cleanHost.slice(0, -suffix.length);
      if (!subdomain || subdomain.includes('.')) {
        throw new Error(
          `Pre-login tenant resolution rejected: Nested or invalid subdomain in host '${cleanHost}'`,
        );
      }
      return subdomain;
    }

    return null;
  }

  /**
   * Resolves public branding information for pre-login display.
   * NEVER grants authenticated tenant context or operational privileges.
   */
  async resolvePublicBranding(hostHeader: string): Promise<TenantPublicBranding | null> {
    const slug = this.resolveSlugFromHost(hostHeader);
    if (!slug) {
      return null;
    }

    return this.tenantDb.runPlatform(
      {
        reason: `Pre-login branding resolution for slug: ${slug}`,
        actorId: 'pre_login_resolver',
      },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { slug },
          select: {
            id: true,
            name: true,
            slug: true,
            type: true,
            status: true,
          },
        });
        return tenant;
      },
    );
  }
}
