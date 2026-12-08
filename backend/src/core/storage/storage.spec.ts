import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import sharp from 'sharp';
import { describe, expect, it, vi } from 'vitest';
import type { ConfigService } from '../config/config.service.js';
import { FileOptimizerService } from './file-optimizer.service.js';
import { StorageService } from './storage.service.js';

const TENANT_A = '11111111-1111-4111-a111-111111111111';
const TENANT_B = '22222222-2222-4222-a222-222222222222';

function createMockConfig(provider: 'local' | 'r2' = 'local'): ConfigService {
  return {
    get: vi.fn((key: string) => {
      if (key === 'storageProvider') return provider;
      if (key === 'storageSignedUrlTtlSeconds') return 300;
      if (provider === 'r2') {
        if (key === 'r2Endpoint') return 'https://example.r2.cloudflarestorage.com';
        if (key === 'r2Bucket') return 'smart-campus-test';
        if (key === 'r2AccessKeyId') return { unwrap: () => 'test-access-key' };
        if (key === 'r2SecretAccessKey') return { unwrap: () => 'test-secret-key' };
      }
      return undefined;
    }),
  } as unknown as ConfigService;
}

describe('Core Storage & FileOptimizer Security & Compression Tests', () => {
  const optimizer = new FileOptimizerService();

  it('automatically resizes and compresses large PNG images into WebP', async () => {
    // Generate a 2400x1600 synthetic PNG image
    const rawPng = await sharp({
      create: {
        width: 2400,
        height: 1600,
        channels: 3,
        background: { r: 24, g: 119, b: 242 },
      },
    })
      .png()
      .toBuffer();

    const result = await optimizer.optimizeAndValidate(rawPng, {
      allowedKinds: ['image'],
      maxWidth: 1600,
      maxHeight: 1600,
      quality: 78,
    });

    expect(result.mimeType).toBe('image/webp');
    expect(result.ext).toBe('webp');
    expect(result.optimizedBytes).toBeLessThan(result.originalBytes);

    const meta = await sharp(result.buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.width).toBeLessThanOrEqual(1600);
    expect(meta.height).toBeLessThanOrEqual(1600);
  });

  it('validates and optimizes PDF documents via pdf-lib', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([400, 400]);
    const pdfBytes = Buffer.from(await doc.save({ useObjectStreams: false }));

    const result = await optimizer.optimizeAndValidate(pdfBytes, {
      allowedKinds: ['pdf'],
    });

    expect(result.mimeType).toBe('application/pdf');
    expect(result.ext).toBe('pdf');
    expect(result.optimizedBytes).toBeLessThanOrEqual(result.originalBytes);
  });

  it('rejects HTML/script/SVG payloads and oversized files', async () => {
    const xssPayload = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    await expect(optimizer.optimizeAndValidate(xssPayload)).rejects.toThrow(BadRequestException);

    const svgPayload = Buffer.from('<svg onload="alert(1)"></svg>', 'utf8');
    await expect(optimizer.optimizeAndValidate(svgPayload)).rejects.toThrow(BadRequestException);

    const oversized = Buffer.alloc(6 * 1024 * 1024, 0x25);
    await expect(
      optimizer.optimizeAndValidate(oversized, { maxBytes: 5 * 1024 * 1024 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks cross-tenant key access and path traversal in StorageService', () => {
    const storage = new StorageService(createMockConfig('local'), optimizer);

    expect(() =>
      storage.assertTenantScopedKey(TENANT_A, `${TENANT_B}/admissions/secret.pdf`),
    ).toThrow(ForbiddenException);

    expect(() =>
      storage.assertTenantScopedKey(TENANT_A, `${TENANT_A}/../${TENANT_B}/secret.pdf`),
    ).toThrow(ForbiddenException);

    expect(storage.assertTenantScopedKey(TENANT_A, `${TENANT_A}/admissions/file.webp`)).toBe(
      `${TENANT_A}/admissions/file.webp`,
    );
  });

  it('uploads, reads, and deletes tenant-scoped compressed files in local fallback mode', async () => {
    const storage = new StorageService(createMockConfig('local'), optimizer);
    expect(storage.isR2Enabled()).toBe(false);

    const png = await sharp({
      create: { width: 200, height: 200, channels: 3, background: { r: 10, g: 120, b: 60 } },
    })
      .png()
      .toBuffer();

    const stored = await storage.upload({
      tenantId: TENANT_A,
      category: 'admissions',
      buffer: png,
    });

    expect(stored.provider).toBe('local');
    expect(stored.key.startsWith(`${TENANT_A}/admissions/`)).toBe(true);
    expect(stored.mimeType).toBe('image/webp');

    const loaded = await storage.getBuffer(TENANT_A, stored.key);
    expect(loaded.buffer.length).toBe(stored.sizeBytes);

    await expect(storage.getBuffer(TENANT_B, stored.key)).rejects.toThrow(ForbiddenException);

    await storage.delete(TENANT_A, stored.key);
  });

  it('detects R2 provider when Cloudflare R2 credentials are configured', () => {
    const storage = new StorageService(createMockConfig('r2'), optimizer);
    expect(storage.isR2Enabled()).toBe(true);
    expect(storage.getProvider()).toBe('r2');
  });
});
