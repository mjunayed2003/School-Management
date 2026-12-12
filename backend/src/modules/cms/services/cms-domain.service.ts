import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { CustomDomainStatus } from '../cms.types.js';

@Injectable()
export class CmsDomainService {
  private readonly logger = new Logger(CmsDomainService.name);

  constructor(@Inject(TenantDbService) private readonly tenantDb: TenantDbService) {}

  private normalizeDomain(domain: string): string {
    const clean = domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '');
    const firstPart = clean.split('/')[0] ?? '';
    return firstPart.split(':')[0] ?? '';
  }

  /**
   * Registers a custom domain for a tenant with a cryptographically random verification token.
   */
  async registerDomain(tenantId: string, rawDomain: string) {
    const domain = this.normalizeDomain(rawDomain);
    const token = `smartcampus-verify-${crypto.randomBytes(16).toString('hex')}`;

    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsCustomDomain.findUnique({
        where: { domain },
      });

      if (existing) {
        if (
          existing.tenantId !== tenantId &&
          existing.verificationStatus === CustomDomainStatus.VERIFIED &&
          existing.isActive
        ) {
          throw new ConflictException(
            `Domain '${domain}' is already verified and actively registered to another institution`,
          );
        }

        // If previously unverified (e.g. pending/failed squatting) or re-registering for this tenant, reset claim
        return tx.cmsCustomDomain.update({
          where: { id: existing.id },
          data: {
            tenantId,
            verificationToken: token,
            verificationStatus: CustomDomainStatus.PENDING,
            isActive: false,
            sslStatus: 'PENDING',
            lastCheckedAt: null,
          },
        });
      }

      return tx.cmsCustomDomain.create({
        data: {
          tenantId,
          domain,
          verificationToken: token,
          verificationStatus: CustomDomainStatus.PENDING,
          isActive: false,
          sslStatus: 'PENDING',
        },
      });
    });
  }

  /**
   * Verifies custom domain via DNS TXT record lookup.
   * Can mock/bypass in test execution via optional flag or test environment variable.
   */
  async verifyDomainDns(tenantId: string, domainId: string, mockDnsTxtRecord?: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const domainRecord = await tx.cmsCustomDomain.findFirst({
        where: { id: domainId, tenantId, deletedAt: null },
      });

      if (!domainRecord) {
        throw new NotFoundException('Custom domain record not found');
      }

      const expectedToken = domainRecord.verificationToken;
      let matched = false;

      if (mockDnsTxtRecord && process.env.NODE_ENV === 'test') {
        matched = mockDnsTxtRecord.includes(expectedToken);
      } else {
        try {
          const txtRecords = await dns.resolveTxt(domainRecord.domain);
          // txtRecords is an array of string arrays, e.g. [['smartcampus-verify-xyz']]
          for (const chunk of txtRecords) {
            const combined = chunk.join('');
            if (combined.includes(expectedToken)) {
              matched = true;
              break;
            }
          }
        } catch (err) {
          this.logger.warn(
            `DNS TXT lookup failed for domain '${domainRecord.domain}': ${(err as Error).message}`,
          );
        }
      }

      if (!matched) {
        await tx.cmsCustomDomain.update({
          where: { tenantId_id: { tenantId, id: domainId } },
          data: {
            verificationStatus: CustomDomainStatus.FAILED,
            lastCheckedAt: new Date(),
          },
        });
        throw new BadRequestException(
          `DNS TXT verification failed for '${domainRecord.domain}'. Please ensure a TXT record containing '${expectedToken}' is configured in your DNS registrar.`,
        );
      }

      // Successfully verified! Activate domain
      const verified = await tx.cmsCustomDomain.update({
        where: { tenantId_id: { tenantId, id: domainId } },
        data: {
          verificationStatus: CustomDomainStatus.VERIFIED,
          verifiedAt: new Date(),
          isActive: true,
          sslStatus: 'ACTIVE',
          lastCheckedAt: new Date(),
        },
      });

      this.logger.log(
        `Custom domain '${domainRecord.domain}' successfully verified and activated for tenant ${tenantId}`,
      );
      return verified;
    });
  }

  /**
   * Resolves tenant ID by verified active custom domain.
   * NEVER serves a tenant's content on an unverified domain!
   */
  async resolveTenantByCustomDomain(hostHeader?: string): Promise<string | null> {
    if (!hostHeader) return null;
    const cleanDomain = this.normalizeDomain(hostHeader);

    return this.tenantDb.runPlatform(
      {
        reason: `Resolve custom domain: ${cleanDomain}`,
        actorId: 'cms-domain-resolver',
      },
      async (tx) => {
        const record = await tx.cmsCustomDomain.findFirst({
          where: {
            domain: cleanDomain,
            verificationStatus: CustomDomainStatus.VERIFIED,
            isActive: true,
            deletedAt: null,
          },
          select: { tenantId: true },
        });

        return record ? record.tenantId : null;
      },
    );
  }

  /**
   * Lists custom domains for a tenant.
   */
  async listDomains(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.cmsCustomDomain.findMany({
        where: { tenantId, deletedAt: null },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  /**
   * Soft-deletes / deactivates a custom domain record.
   */
  async deleteDomain(tenantId: string, domainId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.cmsCustomDomain.findFirst({
        where: { id: domainId, tenantId, deletedAt: null },
      });
      if (!existing) {
        throw new NotFoundException('Custom domain record not found');
      }
      return tx.cmsCustomDomain.update({
        where: { tenantId_id: { tenantId, id: domainId } },
        data: { deletedAt: new Date(), isActive: false },
      });
    });
  }
}
