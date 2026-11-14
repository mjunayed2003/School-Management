import { Inject, Injectable } from '@nestjs/common';
import { TenantDbService } from '../database/tenant-db.service.js';
import type { TenantPublicBranding } from './tenant-context.interface.js';

export const DEFAULT_ALLOWED_BASE_DOMAINS = ['smartcampus.edu.bd', 'localhost', '127.0.0.1'];

@Injectable()
export class TenantResolverService {
  private allowedBaseDomains: string[];

  constructor(@Inject(TenantDbService) private readonly tenantDb: TenantDbService) {
    this.allowedBaseDomains = DEFAULT_ALLOWED_BASE_DOMAINS;
  }

  setAllowedBaseDomains(domains: string[]): void {
    this.allowedBaseDomains = domains.map((d) => d.toLowerCase().trim());
  }

  /**
   * Resolves the tenant slug from an incoming Host header.
   * Validates that the host belongs to the configured base domain allowlist.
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

    // Extract subdomain (e.g. "dhaka-ideal.smartcampus.edu.bd" -> "dhaka-ideal")
    const suffix = `.${matchingBaseDomain}`;
    if (cleanHost.endsWith(suffix)) {
      const subdomain = cleanHost.slice(0, -suffix.length);
      return subdomain || null;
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
