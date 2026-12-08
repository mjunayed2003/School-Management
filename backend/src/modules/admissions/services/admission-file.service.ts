import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '../../../core/config/config.service.js';
import { StorageService } from '../../../core/storage/storage.service.js';
import type { AdmissionDocumentType } from '../admissions.types.js';

export interface StoredDocument {
  documentType: AdmissionDocumentType;
  fileName: string;
  fileSize: number;
  mimeType: string;
  storagePath: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class AdmissionFileService {
  private readonly storageRoot: string;

  constructor(
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Optional()
    @Inject(StorageService)
    private readonly storageService?: StorageService,
  ) {
    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    this.storageRoot = path.resolve(baseRoot, 'uploads');
  }

  private getAppSecret(): string {
    const secret = this.configService.get('jwtAccessSecret');
    return secret ? secret.unwrap() : 'smart-campus-admissions-hmac-secret-min-32-chars';
  }

  private getTenantStorageDir(tenantId: string): string {
    const dir = path.join(this.storageRoot, tenantId, 'admissions');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  /**
   * Validates document by content (magic bytes), size limits, and security boundaries.
   * Stores with a random filename inside tenant-scoped directory.
   */
  processAndStoreDocument(
    tenantId: string,
    documentType: AdmissionDocumentType,
    clientFileName: string,
    contentBase64: string,
  ): StoredDocument {
    // 1. Path traversal defense on original filename
    const safeBase = path.basename(clientFileName);
    if (
      safeBase !== clientFileName ||
      clientFileName.includes('..') ||
      clientFileName.includes('/') ||
      clientFileName.includes('\\')
    ) {
      throw new BadRequestException('Invalid filename path traversal attempt');
    }

    // 2. Decode base64 buffer & verify size
    let buffer: Buffer;
    try {
      buffer = Buffer.from(contentBase64, 'base64');
    } catch {
      throw new BadRequestException('Malformed base64 file content');
    }

    if (buffer.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }

    if (buffer.length > MAX_FILE_SIZE) {
      throw new BadRequestException(
        `Uploaded file exceeds 5 MB limit (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`,
      );
    }

    // 3. Inspect magic bytes for content validation
    const fileMeta = this.detectMagicBytes(buffer);
    if (!fileMeta) {
      throw new BadRequestException(
        'Invalid or disallowed file content. Only PDF, PNG, JPG, and WEBP documents are allowed.',
      );
    }

    // 4. Reject SVG, HTML, or executable polyglot signatures
    const sample = buffer.subarray(0, 1024).toString('utf8').toLowerCase();
    if (
      sample.includes('<script') ||
      sample.includes('<!doctype html') ||
      sample.includes('<svg') ||
      sample.includes('<?xml')
    ) {
      throw new BadRequestException(
        'Security violation: Embedded active content/HTML scripts are forbidden',
      );
    }

    // 5. Generate random, unguessable storage filename
    const randomFileName = `${crypto.randomUUID()}.${fileMeta.ext}`;
    const tenantDir = this.getTenantStorageDir(tenantId);
    const destinationPath = path.join(tenantDir, randomFileName);

    // Write file to tenant-scoped disk
    fs.writeFileSync(destinationPath, buffer);

    return {
      documentType,
      fileName: safeBase,
      fileSize: buffer.length,
      mimeType: fileMeta.mimeType,
      storagePath: path.relative(this.storageRoot, destinationPath).replace(/\\/g, '/'),
    };
  }

  /**
   * Async version backed by StorageService (Cloudflare R2 + automatic WebP/PDF optimization
   * with local-disk fallback).
   */
  async processAndStoreDocumentAsync(
    tenantId: string,
    documentType: AdmissionDocumentType,
    clientFileName: string,
    contentBase64: string,
  ): Promise<StoredDocument> {
    if (!this.storageService) {
      return this.processAndStoreDocument(tenantId, documentType, clientFileName, contentBase64);
    }

    const safeBase = path.basename(clientFileName);
    if (
      safeBase !== clientFileName ||
      clientFileName.includes('..') ||
      clientFileName.includes('/') ||
      clientFileName.includes('\\')
    ) {
      throw new BadRequestException('Invalid filename path traversal attempt');
    }

    const cleanedBase64 = contentBase64.replace(/^data:[^;]+;base64,/, '');
    let buffer: Buffer;
    try {
      buffer = Buffer.from(cleanedBase64, 'base64');
    } catch {
      throw new BadRequestException('Malformed base64 file content');
    }

    const stored = await this.storageService.upload({
      tenantId,
      category: 'admissions',
      buffer,
      optimize: true,
      optimizeOptions: {
        allowedKinds: ['image', 'pdf'],
        maxBytes: MAX_FILE_SIZE,
        maxWidth: 1600,
        maxHeight: 1600,
        quality: 78,
      },
    });

    return {
      documentType,
      fileName: safeBase,
      fileSize: stored.sizeBytes,
      mimeType: stored.mimeType,
      storagePath: stored.key,
    };
  }

  /**
   * Generates a tamper-proof short-lived signed URL for staff inspection.
   */
  generateSignedDocumentUrl(
    tenantId: string,
    storagePath: string,
    ttlSeconds = 900, // 15 minutes default
  ): string {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const dataToSign = `${tenantId}:${storagePath}:${expiresAt}`;
    const signature = crypto
      .createHmac('sha256', this.getAppSecret())
      .update(dataToSign)
      .digest('hex');

    return `/admissions/documents/view?tenantId=${encodeURIComponent(
      tenantId,
    )}&path=${encodeURIComponent(storagePath)}&expiresAt=${expiresAt}&sig=${signature}`;
  }

  /**
   * Validates signed URL token and serves the document.
   */
  verifyAndServeDocument(
    tenantId: string,
    relativeStoragePath: string,
    expiresAt: number,
    signature: string,
  ): { buffer: Buffer; mimeType: string } {
    // 1. Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (now > expiresAt) {
      throw new ForbiddenException('Signed document URL has expired');
    }

    // 2. Verify signature
    const dataToSign = `${tenantId}:${relativeStoragePath}:${expiresAt}`;
    const expectedSignature = crypto
      .createHmac('sha256', this.getAppSecret())
      .update(dataToSign)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'hex');
    const expectedBuf = Buffer.from(expectedSignature, 'hex');

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenException('Invalid or tampered document signature');
    }

    // 3. Prevent path traversal outside storage root
    const resolvedPath = path.resolve(this.storageRoot, relativeStoragePath);
    if (!resolvedPath.startsWith(path.resolve(this.storageRoot))) {
      throw new BadRequestException('Invalid storage path');
    }

    // 4. Verify tenant scoping
    const tenantDir = path.resolve(this.storageRoot, tenantId);
    if (!resolvedPath.startsWith(tenantDir)) {
      throw new ForbiddenException('Cross-tenant file access blocked');
    }

    if (!fs.existsSync(resolvedPath)) {
      throw new NotFoundException('Requested document not found');
    }

    const buffer = fs.readFileSync(resolvedPath);
    const meta = this.detectMagicBytes(buffer);
    const mimeType = meta ? meta.mimeType : 'application/octet-stream';

    return { buffer, mimeType };
  }

  /**
   * Async signed-document reader supporting both Cloudflare R2 and local disk.
   */
  async verifyAndServeDocumentAsync(
    tenantId: string,
    relativeStoragePath: string,
    expiresAt: number,
    signature: string,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    const now = Math.floor(Date.now() / 1000);
    if (now > expiresAt) {
      throw new ForbiddenException('Signed document URL has expired');
    }

    const dataToSign = `${tenantId}:${relativeStoragePath}:${expiresAt}`;
    const expectedSignature = crypto
      .createHmac('sha256', this.getAppSecret())
      .update(dataToSign)
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'hex');
    const expectedBuf = Buffer.from(expectedSignature, 'hex');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenException('Invalid or tampered document signature');
    }

    if (this.storageService?.isR2Enabled()) {
      const { buffer, mimeType } = await this.storageService.getBuffer(
        tenantId,
        relativeStoragePath,
      );
      const detected = this.detectMagicBytes(buffer);
      return {
        buffer,
        mimeType: mimeType ?? detected?.mimeType ?? 'application/octet-stream',
      };
    }

    return this.verifyAndServeDocument(tenantId, relativeStoragePath, expiresAt, signature);
  }

  /**
   * Content validation using magic bytes.
   */
  private detectMagicBytes(buffer: Buffer): { mimeType: string; ext: string } | null {
    if (buffer.length < 4) return null;

    // PDF: %PDF- (0x25 0x50 0x44 0x46)
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
      return { mimeType: 'application/pdf', ext: 'pdf' };
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    ) {
      return { mimeType: 'image/png', ext: 'png' };
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { mimeType: 'image/jpeg', ext: 'jpg' };
    }

    // WEBP: RIFF....WEBP
    if (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { mimeType: 'image/webp', ext: 'webp' };
    }

    return null;
  }
}
