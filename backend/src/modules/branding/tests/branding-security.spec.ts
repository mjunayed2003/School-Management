import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { wrapSecret } from '../../../core/config/secret.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { BrandingPermissionGuard } from '../guards/branding-permission.guard.js';
import { BrandingService } from '../services/branding.service.js';
import {
  getContrastRatio,
  hasAcceptableContrast,
  isValidHexColor,
} from '../utils/color-contrast.js';
import {
  detectMagicBytes,
  generateSignedUrlToken,
  sanitizeAndReencodeImage,
  verifySignedUrlToken,
} from '../utils/image-sanitizer.js';

describe('Branding Module Security & File Protection (backend/src/modules/branding)', () => {
  const TENANT_A = '11111111-1111-4111-8111-111111111111';
  const TENANT_B = '22222222-2222-4222-8222-222222222222';
  const ACTOR_ADMIN = 'admin-user-id';
  const ACTOR_TEACHER = 'teacher-user-id';
  const APP_SECRET = 'a'.repeat(64); // 64-char secret

  const db = {
    tenants: [
      {
        id: TENANT_A,
        slug: 'dhaka-school',
        subdomain: 'dhaka-school',
        nameBn: 'ঢাকা আইডিয়াল স্কুল',
        nameEn: 'Dhaka Ideal School',
        deletedAt: null,
      },
      {
        id: TENANT_B,
        slug: 'ctg-madrasa',
        subdomain: 'ctg-madrasa',
        nameBn: 'চট্টগ্রাম মডেল মাদ্রাসা',
        nameEn: 'Chittagong Model Madrasa',
        deletedAt: null,
      },
    ] as any[],
    brandings: [] as any[],
    auditLogs: [] as any[],
    userRoles: [] as any[],
  };

  const createMockTx = (activeTenantId: string) => ({
    tenant: {
      findUnique: vi.fn(async ({ where }: any) => {
        return db.tenants.find((t) => t.id === (where.id || activeTenantId)) || null;
      }),
      findUniqueOrThrow: vi.fn(async ({ where }: any) => {
        const found = db.tenants.find((t) => t.id === (where.id || activeTenantId));
        if (!found) throw new Error('Tenant not found');
        return found;
      }),
      findFirst: vi.fn(async ({ where }: any) => {
        return (
          db.tenants.find((t) => {
            if (where.deletedAt === null && t.deletedAt !== null) return false;
            if (where.id && t.id !== where.id) return false;
            if (where.OR) {
              const matched = where.OR.some(
                (cond: any) =>
                  (cond.subdomain && t.subdomain === cond.subdomain) ||
                  (cond.slug && t.slug === cond.slug),
              );
              if (!matched) return false;
            }
            return true;
          }) || null
        );
      }),
    },
    tenantBranding: {
      findFirst: vi.fn(async ({ where }: any) => {
        return (
          db.brandings.find((b) => {
            if (b.tenantId !== activeTenantId) return false;
            if (where.deletedAt === null && b.deletedAt !== null) return false;
            return true;
          }) || null
        );
      }),
      create: vi.fn(async ({ data }: any) => {
        const item = { ...data, id: `branding-${db.brandings.length + 1}`, deletedAt: null };
        db.brandings.push(item);
        return item;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const idx = db.brandings.findIndex((b) => b.id === where.id);
        if (idx === -1) throw new Error('Not found');
        db.brandings[idx] = { ...db.brandings[idx], ...data };
        return db.brandings[idx];
      }),
    },
    userRole: {
      findFirst: vi.fn(async () => null),
    },
  });

  const mockTenantDb = {
    run: vi.fn(async (tenantId: string, callback: any) => {
      const tx = createMockTx(tenantId);
      return callback(tx);
    }),
    runPlatform: vi.fn(async (_context: any, callback: any) => {
      const tx = createMockTx('');
      return callback(tx);
    }),
  } as unknown as TenantDbService;

  const mockAuditService = {
    record: vi.fn(async (_tx: any, event: any) => {
      db.auditLogs.push(event);
      return { id: `audit-${db.auditLogs.length}` };
    }),
  } as unknown as AuditService;

  const mockConfigService = {
    get: vi.fn((key: string) => {
      if (key === 'jwtAccessSecret') return wrapSecret(APP_SECRET);
      return undefined;
    }),
  } as unknown as ConfigService;

  let service: BrandingService;

  beforeEach(() => {
    db.brandings.length = 0;
    db.auditLogs.length = 0;
    db.userRoles.length = 0;

    service = new BrandingService(mockTenantDb, mockAuditService, mockConfigService);
  });

  // ============================================================================
  // 1. File Security & Magic Byte Validation
  // ============================================================================
  describe('1. File Upload Security & Magic Byte Inspection', () => {
    it('rejects a malicious file spoofing .png extension with non-image text content', async () => {
      const fakePngBuffer = Buffer.from('This is a text file pretending to be a PNG', 'utf-8');
      expect(() => detectMagicBytes(fakePngBuffer)).toThrow(BadRequestException);
      await expect(sanitizeAndReencodeImage(fakePngBuffer, 'logo')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('strictly rejects SVG or XML payloads to prevent XXE, SSRF, and XSS', async () => {
      const svgPayload = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg"><script>alert("XSS")</script></svg>',
        'utf-8',
      );
      expect(() => detectMagicBytes(svgPayload)).toThrow(BadRequestException);
      await expect(sanitizeAndReencodeImage(svgPayload, 'logo')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects PHP or HTML script payloads even if embedded in header', async () => {
      const phpPayload = Buffer.from('<?php system($_GET["cmd"]); ?>', 'utf-8');
      expect(() => detectMagicBytes(phpPayload)).toThrow(BadRequestException);
    });

    it('rejects oversized uploads exceeding the 2MB logo limit', async () => {
      // 2.1 MB buffer with PNG header
      const oversized = Buffer.alloc(2.1 * 1024 * 1024);
      oversized[0] = 0x89;
      oversized[1] = 0x50;
      oversized[2] = 0x4e;
      oversized[3] = 0x47;
      oversized[4] = 0x0d;
      oversized[5] = 0x0a;
      oversized[6] = 0x1a;
      oversized[7] = 0x0a;

      await expect(sanitizeAndReencodeImage(oversized, 'logo')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('accepts and server-side re-encodes a valid PNG image via Sharp, stripping metadata', async () => {
      // Create a valid 1x1 transparent PNG buffer
      const validPngBase64 =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const validPng = Buffer.from(validPngBase64, 'base64');

      const result = await sanitizeAndReencodeImage(validPng, 'logo');
      expect(result.detectedType).toBe('png');
      expect(result.mimeType).toBe('image/png');
      expect(result.sanitizedBuffer.length).toBeGreaterThan(0);
      // Header check of re-encoded output: must be valid PNG
      expect(result.sanitizedBuffer[0]).toBe(0x89);
      expect(result.sanitizedBuffer[1]).toBe(0x50);
    });
  });

  // ============================================================================
  // 2. Color Validation & WCAG AA Contrast Check
  // ============================================================================
  describe('2. Color Validation & WCAG Contrast', () => {
    it('validates hex color syntax', () => {
      expect(isValidHexColor('#1E40AF')).toBe(true);
      expect(isValidHexColor('#FFF')).toBe(true);
      expect(isValidHexColor('1E40AF')).toBe(false);
      expect(isValidHexColor('#ZZZZZZ')).toBe(false);
    });

    it('calculates WCAG contrast ratio accurately', () => {
      // White on Black is 21:1
      const ratioMax = getContrastRatio('#FFFFFF', '#000000');
      expect(ratioMax).toBeCloseTo(21, 0);

      // Navy Blue (#1E40AF) against White (#FFFFFF)
      const ratioNavy = getContrastRatio('#1E40AF', '#FFFFFF');
      expect(ratioNavy).toBeGreaterThanOrEqual(4.5); // WCAG AA pass
    });

    it('verifies acceptable contrast against standard light or dark background', () => {
      expect(hasAcceptableContrast('#1E40AF')).toBe(true); // Navy blue passes
      expect(hasAcceptableContrast('#000000')).toBe(true); // Black passes
      expect(hasAcceptableContrast('#FFFFFF')).toBe(true); // White passes against black
    });
  });

  // ============================================================================
  // 3. Short-Lived Signed URLs & Cross-Tenant Access Rejection
  // ============================================================================
  describe('3. Short-Lived Signed URLs & Cross-Tenant Security', () => {
    it('generates an authentic signed URL token and verifies it successfully', () => {
      const { expiresAt, signature } = generateSignedUrlToken(
        APP_SECRET,
        TENANT_A,
        'logo-123.png',
        3600,
      );

      const isValid = verifySignedUrlToken(
        APP_SECRET,
        TENANT_A,
        'logo-123.png',
        expiresAt,
        signature,
      );
      expect(isValid).toBe(true);
    });

    it('rejects tampered or forged signatures', () => {
      const { expiresAt, signature } = generateSignedUrlToken(
        APP_SECRET,
        TENANT_A,
        'logo-123.png',
        3600,
      );

      // Attacker attempts to tamper with file path or tenant
      const isTamperedPath = verifySignedUrlToken(
        APP_SECRET,
        TENANT_A,
        'other-file.png',
        expiresAt,
        signature,
      );
      expect(isTamperedPath).toBe(false);

      // Attacker attempts to access Tenant A file using Tenant B ID
      const isCrossTenant = verifySignedUrlToken(
        APP_SECRET,
        TENANT_B,
        'logo-123.png',
        expiresAt,
        signature,
      );
      expect(isCrossTenant).toBe(false);
    });

    it('rejects expired signed URLs', () => {
      const pastExpiresAt = Math.floor(Date.now() / 1000) - 100; // Expired 100s ago
      const { signature } = generateSignedUrlToken(APP_SECRET, TENANT_A, 'logo-123.png', -100);

      const isExpired = verifySignedUrlToken(
        APP_SECRET,
        TENANT_A,
        'logo-123.png',
        pastExpiresAt,
        signature,
      );
      expect(isExpired).toBe(false);
    });

    it('throws ForbiddenException when serveSignedFile encounters an invalid signature', () => {
      expect(() => {
        service.serveSignedFile(
          TENANT_A,
          'logo-123.png',
          Math.floor(Date.now() / 1000) + 3600,
          'invalid-sig',
        );
      }).toThrow(ForbiddenException);
    });

    it('prevents path traversal attempts in asset retrieval', () => {
      expect(() => {
        service.serveSignedFile(
          TENANT_A,
          '../../etc/passwd',
          Math.floor(Date.now() / 1000) + 3600,
          'sig',
        );
      }).toThrow(BadRequestException);
    });
  });

  // ============================================================================
  // 4. RBAC & Unauthorized Branding Changes
  // ============================================================================
  describe('4. RBAC & Branding Permissions', () => {
    it('blocks TEACHER from managing branding with 403 ForbiddenException', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('manage'),
      };
      const guard = new BrandingPermissionGuard(mockReflector as any, mockTenantDb);

      const teacherContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_TEACHER, role: 'TEACHER' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      await expect(guard.canActivate(teacherContext)).rejects.toThrow(ForbiddenException);
    });

    it('allows PRINCIPAL and ADMIN to update branding', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('manage'),
      };
      const guard = new BrandingPermissionGuard(mockReflector as any, mockTenantDb);

      const adminContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_ADMIN, role: 'ADMIN' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      expect(await guard.canActivate(adminContext)).toBe(true);
    });

    it('allows all authenticated roles to read branding', async () => {
      const mockReflector = {
        getAllAndOverride: vi.fn().mockReturnValue('read'),
      };
      const guard = new BrandingPermissionGuard(mockReflector as any, mockTenantDb);

      const teacherContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            user: { tenantId: TENANT_A, userId: ACTOR_TEACHER, role: 'TEACHER' },
          }),
        }),
        getHandler: vi.fn(),
        getClass: vi.fn(),
      } as any;

      expect(await guard.canActivate(teacherContext)).toBe(true);
    });
  });

  // ============================================================================
  // 5. Public Login Branding Endpoint
  // ============================================================================
  describe('5. Public Login Branding Endpoint', () => {
    it('returns only non-sensitive branding fields resolved by subdomain', async () => {
      const publicBranding = await service.getPublicLoginBranding('dhaka-school');

      expect(publicBranding).toBeDefined();
      expect(publicBranding.institutionNameBn).toBe('ঢাকা আইডিয়াল স্কুল');
      expect(publicBranding.institutionNameEn).toBe('Dhaka Ideal School');
      expect(publicBranding.primaryColor).toBe('#1E40AF');

      // Sensitive fields must NOT be returned in public endpoint
      expect((publicBranding as any).address).toBeUndefined();
      expect((publicBranding as any).phone).toBeUndefined();
      expect((publicBranding as any).email).toBeUndefined();
      expect((publicBranding as any).eiin).toBeUndefined();
      expect((publicBranding as any).registrationNumber).toBeUndefined();
    });
  });
});
