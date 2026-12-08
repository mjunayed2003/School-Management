import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { StorageService } from '../../../core/storage/storage.service.js';
import type { UpdateBrandingDto } from '../dto/branding.dto.js';
import {
  generateSignedUrlToken,
  sanitizeAndReencodeImage,
  verifySignedUrlToken,
} from '../utils/image-sanitizer.js';

@Injectable()
export class BrandingService {
  private readonly storageRoot: string;

  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(ConfigService) private readonly configService: ConfigService,
    @Optional() @Inject(StorageService) private readonly storageService?: StorageService,
  ) {
    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    this.storageRoot = path.resolve(baseRoot, 'uploads');
  }

  private getAppSecret(): string {
    const secret = this.configService.get('jwtAccessSecret');
    return secret ? secret.unwrap() : 'smart-campus-branding-hmac-secret-min-32-chars';
  }

  private getTenantStorageDir(tenantId: string): string {
    const dir = path.join(this.storageRoot, tenantId, 'branding');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  /**
   * Generates a short-lived signed URL for an uploaded branding asset.
   */
  getSignedAssetUrl(tenantId: string, fileName: string | null | undefined): string | null {
    if (!fileName) return null;
    const { expiresAt, signature } = generateSignedUrlToken(
      this.getAppSecret(),
      tenantId,
      fileName,
      3600, // 1 hour TTL
    );
    return `/api/branding/assets/${encodeURIComponent(fileName)}?tenantId=${tenantId}&expiresAt=${expiresAt}&signature=${signature}`;
  }

  /**
   * Retrieves full branding configuration for the authenticated tenant.
   */
  async getBranding(tenantId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      let branding = await tx.tenantBranding.findFirst({
        where: { tenantId, deletedAt: null },
      });

      if (!branding) {
        // Fall back to tenant master info
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });
        if (!tenant) throw new NotFoundException('Tenant not found');

        branding = await tx.tenantBranding.create({
          data: {
            tenantId,
            institutionNameBn: tenant.nameBn,
            institutionNameEn: tenant.nameEn,
            primaryColor: '#1E40AF',
            secondaryColor: '#F3F4F6',
          },
        });
      }

      return {
        ...branding,
        logoUrl: this.getSignedAssetUrl(tenantId, branding.logoPath),
        faviconUrl: this.getSignedAssetUrl(tenantId, branding.faviconPath),
      };
    });
  }

  /**
   * Public login branding endpoint - returns only non-sensitive fields.
   */
  async getPublicLoginBranding(tenantIdentifier: string) {
    // Look up tenant by ID or slug/subdomain
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      tenantIdentifier,
    );

    let tenantId = tenantIdentifier;

    if (!isUuid) {
      // Find tenant ID by subdomain or slug
      const found = await this.tenantDb.runPlatform(
        {
          reason: 'Public branding resolution for login screen',
          actorId: 'system-public-resolver',
        },
        async (prisma) => {
          return prisma.tenant.findFirst({
            where: {
              OR: [{ subdomain: tenantIdentifier }, { slug: tenantIdentifier }],
              deletedAt: null,
            },
            select: { id: true },
          });
        },
      );

      if (!found) {
        throw new NotFoundException(`Tenant '${tenantIdentifier}' not found`);
      }
      tenantId = found.id;
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const branding = await tx.tenantBranding.findFirst({
        where: { tenantId, deletedAt: null },
      });

      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
      });

      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }

      return {
        tenantId: tenant.id,
        institutionNameBn: branding?.institutionNameBn ?? tenant.nameBn,
        institutionNameEn: branding?.institutionNameEn ?? tenant.nameEn,
        institutionNameAr: branding?.institutionNameAr ?? null,
        primaryColor: branding?.primaryColor ?? '#1E40AF',
        secondaryColor: branding?.secondaryColor ?? '#F3F4F6',
        logoUrl: this.getSignedAssetUrl(tenantId, branding?.logoPath),
        faviconUrl: this.getSignedAssetUrl(tenantId, branding?.faviconPath),
        headerText: branding?.headerText ?? null,
      };
    });
  }

  /**
   * Updates branding details.
   */
  async updateBranding(tenantId: string, dto: UpdateBrandingDto, actorId: string) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.tenantBranding.findFirst({
        where: { tenantId, deletedAt: null },
      });

      const updateData = {
        institutionNameBn: dto.institutionNameBn,
        institutionNameEn: dto.institutionNameEn,
        institutionNameAr: dto.institutionNameAr ?? null,
        primaryColor: dto.primaryColor,
        secondaryColor: dto.secondaryColor,
        address: dto.address ?? null,
        phone: dto.phone ?? null,
        email: dto.email ?? null,
        website: dto.website ?? null,
        eiin: dto.eiin ?? null,
        registrationNumber: dto.registrationNumber ?? null,
        headerText: dto.headerText ?? null,
        footerText: dto.footerText ?? null,
      };

      let updated;
      if (existing) {
        updated = await tx.tenantBranding.update({
          where: { id: existing.id },
          data: updateData,
        });
      } else {
        updated = await tx.tenantBranding.create({
          data: {
            tenantId,
            ...updateData,
          },
        });
      }

      if (tx.tenant?.update) {
        await tx.tenant.update({
          where: { id: tenantId },
          data: {
            name: dto.institutionNameEn,
            nameBn: dto.institutionNameBn,
            nameEn: dto.institutionNameEn,
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: 'BRANDING_UPDATED',
        entityType: 'TenantBranding',
        entityId: updated.id,
        newValues: {
          institutionNameEn: updated.institutionNameEn,
          primaryColor: updated.primaryColor,
        },
      });

      return {
        ...updated,
        logoUrl: this.getSignedAssetUrl(tenantId, updated.logoPath),
        faviconUrl: this.getSignedAssetUrl(tenantId, updated.faviconPath),
      };
    });
  }

  /**
   * Uploads and sanitizes a tenant logo.
   */
  async uploadLogo(tenantId: string, buffer: Buffer, actorId: string) {
    const { sanitizedBuffer } = await sanitizeAndReencodeImage(buffer, 'logo');
    let fileName: string;
    if (this.storageService) {
      const stored = await this.storageService.upload({
        tenantId,
        category: 'branding',
        buffer: sanitizedBuffer,
        optimize: true,
        optimizeOptions: {
          allowedKinds: ['image'],
          maxWidth: 512,
          maxHeight: 512,
          quality: 82,
          outputFormat: 'webp',
        },
      });
      fileName = path.basename(stored.key);
    } else {
      fileName = `${crypto.randomUUID()}.png`;
      const storageDir = this.getTenantStorageDir(tenantId);
      const fullPath = path.join(storageDir, fileName);
      fs.writeFileSync(fullPath, sanitizedBuffer);
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      let branding = await tx.tenantBranding.findFirst({
        where: { tenantId, deletedAt: null },
      });

      if (!branding) {
        const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
        branding = await tx.tenantBranding.create({
          data: {
            tenantId,
            institutionNameBn: tenant.nameBn,
            institutionNameEn: tenant.nameEn,
            logoPath: fileName,
          },
        });
      } else {
        branding = await tx.tenantBranding.update({
          where: { id: branding.id },
          data: { logoPath: fileName },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: 'BRANDING_LOGO_UPLOADED',
        entityType: 'TenantBranding',
        entityId: branding.id,
        newValues: { logoPath: fileName },
      });

      return {
        logoPath: fileName,
        logoUrl: this.getSignedAssetUrl(tenantId, fileName),
      };
    });
  }

  /**
   * Uploads and sanitizes a tenant favicon.
   */
  async uploadFavicon(tenantId: string, buffer: Buffer, actorId: string) {
    const { sanitizedBuffer } = await sanitizeAndReencodeImage(buffer, 'favicon');
    let fileName: string;
    if (this.storageService) {
      const stored = await this.storageService.upload({
        tenantId,
        category: 'branding',
        buffer: sanitizedBuffer,
        optimize: true,
        optimizeOptions: {
          allowedKinds: ['image'],
          maxWidth: 64,
          maxHeight: 64,
          quality: 85,
          outputFormat: 'webp',
        },
      });
      fileName = path.basename(stored.key);
    } else {
      fileName = `${crypto.randomUUID()}.png`;
      const storageDir = this.getTenantStorageDir(tenantId);
      const fullPath = path.join(storageDir, fileName);
      fs.writeFileSync(fullPath, sanitizedBuffer);
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      let branding = await tx.tenantBranding.findFirst({
        where: { tenantId, deletedAt: null },
      });

      if (!branding) {
        const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId } });
        branding = await tx.tenantBranding.create({
          data: {
            tenantId,
            institutionNameBn: tenant.nameBn,
            institutionNameEn: tenant.nameEn,
            faviconPath: fileName,
          },
        });
      } else {
        branding = await tx.tenantBranding.update({
          where: { id: branding.id },
          data: { faviconPath: fileName },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: 'BRANDING_FAVICON_UPLOADED',
        entityType: 'TenantBranding',
        entityId: branding.id,
        newValues: { faviconPath: fileName },
      });

      return {
        faviconPath: fileName,
        faviconUrl: this.getSignedAssetUrl(tenantId, fileName),
      };
    });
  }

  /**
   * Serves an asset requested by signed URL, enforcing tenant scoping and signature validity.
   */
  serveSignedFile(
    tenantId: string,
    fileName: string,
    expiresAt: number,
    signature: string,
  ): { buffer: Buffer; mimeType: string } {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const safeFileNameRegex = /^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i;

    if (!uuidRegex.test(tenantId)) {
      throw new BadRequestException('Invalid tenant ID format');
    }
    if (!safeFileNameRegex.test(fileName)) {
      throw new BadRequestException('Invalid filename path traversal attempt');
    }

    const safeName = path.basename(fileName);
    if (
      safeName !== fileName ||
      fileName.includes('..') ||
      fileName.includes('/') ||
      fileName.includes('\\')
    ) {
      throw new BadRequestException('Invalid filename path traversal attempt');
    }

    const tenantStorage = this.getTenantStorageDir(tenantId);
    const resolvedPath = path.resolve(tenantStorage, safeName);
    if (!resolvedPath.startsWith(path.resolve(tenantStorage))) {
      throw new BadRequestException('Invalid filename path traversal attempt');
    }

    const isValid = verifySignedUrlToken(
      this.getAppSecret(),
      tenantId,
      safeName,
      expiresAt,
      signature,
    );

    if (!isValid) {
      throw new ForbiddenException('Invalid, tampered, or expired asset signature');
    }

    const filePath = resolvedPath;
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Requested branding asset not found');
    }

    const buffer = fs.readFileSync(filePath);
    const mimeType = safeName.endsWith('.webp') ? 'image/webp' : 'image/png';
    return { buffer, mimeType };
  }

  async serveSignedFileAsync(
    tenantId: string,
    fileName: string,
    expiresAt: number,
    signature: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const safeFileNameRegex = /^[a-zA-Z0-9_-]+\.(png|jpe?g|webp)$/i;
    if (!uuidRegex.test(tenantId) || !safeFileNameRegex.test(fileName)) {
      throw new BadRequestException('Invalid asset parameters');
    }
    const safeName = path.basename(fileName);
    const isValid = verifySignedUrlToken(
      this.getAppSecret(),
      tenantId,
      safeName,
      expiresAt,
      signature,
    );
    if (!isValid) {
      throw new ForbiddenException('Invalid, tampered, or expired asset signature');
    }

    if (this.storageService?.isR2Enabled()) {
      const { buffer, mimeType } = await this.storageService.getBuffer(
        tenantId,
        `${tenantId}/branding/${safeName}`,
      );
      return {
        buffer,
        mimeType: mimeType ?? (safeName.endsWith('.webp') ? 'image/webp' : 'image/png'),
      };
    }

    return this.serveSignedFile(tenantId, fileName, expiresAt, signature);
  }
}
