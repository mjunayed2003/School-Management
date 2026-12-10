import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '../config/config.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { FileOptimizerService, type OptimizeFileOptions } from './file-optimizer.service.js';

export interface UploadObjectParams {
  tenantId: string;
  category: string;
  buffer: Buffer;
  optimize?: boolean;
  optimizeOptions?: OptimizeFileOptions;
  /** Used only when optimize === false (e.g. server-generated CSV/XLSX/PDF exports). */
  mimeType?: string;
  ext?: string;
  /** Optional explicit filename (sanitized random UUID is used if omitted). */
  fileName?: string;
}

export interface StoredObjectResult {
  key: string;
  mimeType: string;
  sizeBytes: number;
  originalBytes: number;
  sha256?: string;
  provider: 'r2' | 'local';
  publicUrl?: string;
}

const SAFE_SEGMENT_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

@Injectable()
export class StorageService {
  private readonly s3Client: S3Client | null;
  private readonly bucket: string | null;
  private readonly publicUrlBase: string | null;
  private readonly provider: 'r2' | 'local';
  private readonly localRoot: string;
  private readonly defaultSignedUrlTtl: number;

  constructor(
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(FileOptimizerService)
    private readonly optimizer: FileOptimizerService,
  ) {
    const provider = this.configService.get('storageProvider');
    const endpoint = this.configService.get('r2Endpoint');
    const bucket = this.configService.get('r2Bucket');
    const accessKeyId = this.configService.get('r2AccessKeyId')?.unwrap();
    const secretAccessKey = this.configService.get('r2SecretAccessKey')?.unwrap();

    this.defaultSignedUrlTtl = this.configService.get('storageSignedUrlTtlSeconds') ?? 300;
    this.publicUrlBase = this.configService.get('r2PublicUrl') ?? null;

    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    this.localRoot = path.resolve(baseRoot, 'uploads');

    if (provider === 'r2' && endpoint && bucket && accessKeyId && secretAccessKey) {
      this.provider = 'r2';
      this.bucket = bucket;
      this.s3Client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
        forcePathStyle: true,
      });
      appLogger.info({ context: 'Storage', bucket }, 'Cloudflare R2 Object Storage enabled');
    } else {
      this.provider = 'local';
      this.bucket = null;
      this.s3Client = null;
      appLogger.info(
        { context: 'Storage' },
        'StorageService running in local-disk fallback mode (set R2_* env vars to enable Cloudflare R2)',
      );
    }
  }

  isR2Enabled(): boolean {
    return this.provider === 'r2' && this.s3Client !== null && this.bucket !== null;
  }

  getProvider(): 'r2' | 'local' {
    return this.provider;
  }

  /**
   * Validates tenantId and category segments and enforces strict tenant key scoping.
   */
  assertTenantScopedKey(tenantId: string, key: string): string {
    const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!normalized || normalized.includes('..') || normalized.includes('\0')) {
      throw new ForbiddenException('Invalid storage key');
    }
    if (!normalized.startsWith(`${tenantId}/`)) {
      throw new ForbiddenException('Cross-tenant storage access denied');
    }
    return normalized;
  }

  private buildObjectKey(
    tenantId: string,
    category: string,
    ext: string,
    fileName?: string,
  ): string {
    if (!SAFE_SEGMENT_REGEX.test(tenantId)) {
      throw new BadRequestException('Invalid tenant identifier for storage');
    }
    const cleanCategory = category
      .split('/')
      .filter(Boolean)
      .map((seg) => {
        if (!SAFE_SEGMENT_REGEX.test(seg)) {
          throw new BadRequestException(`Invalid storage category segment: ${seg}`);
        }
        return seg;
      })
      .join('/');

    const safeExt = ext.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'bin';
    const baseName = fileName
      ? path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '_')
      : `${crypto.randomUUID()}.${safeExt}`;

    return `${tenantId}/${cleanCategory}/${baseName}`;
  }

  /**
   * Uploads an object to Cloudflare R2 (or local-disk fallback).
   * Automatically validates magic bytes and compresses images/PDFs when optimize !== false.
   */
  async upload(params: UploadObjectParams): Promise<StoredObjectResult> {
    let finalBuffer = params.buffer;
    let finalMime = params.mimeType ?? 'application/octet-stream';
    let finalExt = params.ext ?? 'bin';
    const originalBytes = params.buffer.length;

    if (params.optimize !== false) {
      const optimized = await this.optimizer.optimizeAndValidate(
        params.buffer,
        params.optimizeOptions,
      );
      finalBuffer = optimized.buffer;
      finalMime = optimized.mimeType;
      finalExt = optimized.ext;
    }

    const key = this.buildObjectKey(params.tenantId, params.category, finalExt, params.fileName);
    const sha256 = crypto.createHash('sha256').update(finalBuffer).digest('hex');

    if (this.isR2Enabled()) {
      await this.s3Client!.send(
        new PutObjectCommand({
          Bucket: this.bucket!,
          Key: key,
          Body: finalBuffer,
          ContentType: finalMime,
          ContentDisposition: 'inline',
          CacheControl: 'private, max-age=3600',
        }),
      );

      return {
        key,
        mimeType: finalMime,
        sizeBytes: finalBuffer.length,
        originalBytes,
        sha256,
        provider: 'r2',
        ...(this.publicUrlBase ? { publicUrl: `${this.publicUrlBase}/${key}` } : {}),
      };
    }

    // Local disk fallback
    const destPath = path.resolve(this.localRoot, key);
    if (!destPath.startsWith(this.localRoot)) {
      throw new ForbiddenException('Storage path traversal blocked');
    }
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, finalBuffer);

    return {
      key,
      mimeType: finalMime,
      sizeBytes: finalBuffer.length,
      originalBytes,
      sha256,
      provider: 'local',
    };
  }

  /**
   * Reads a tenant-scoped object as a Buffer from Cloudflare R2 or local disk.
   */
  async getBuffer(tenantId: string, key: string): Promise<{ buffer: Buffer; mimeType?: string }> {
    const safeKey = this.assertTenantScopedKey(tenantId, key);

    if (this.isR2Enabled()) {
      try {
        const res = await this.s3Client!.send(
          new GetObjectCommand({
            Bucket: this.bucket!,
            Key: safeKey,
          }),
        );
        if (!res.Body) {
          throw new NotFoundException('Stored file not found');
        }
        const bytes = await res.Body.transformToByteArray();
        return {
          buffer: Buffer.from(bytes),
          ...(res.ContentType ? { mimeType: res.ContentType } : {}),
        };
      } catch (err) {
        if (err instanceof NotFoundException) throw err;
        throw new NotFoundException('Stored file not found');
      }
    }

    const localPath = path.resolve(this.localRoot, safeKey);
    if (!localPath.startsWith(this.localRoot) || !fs.existsSync(localPath)) {
      throw new NotFoundException('Stored file not found');
    }
    return { buffer: fs.readFileSync(localPath) };
  }

  /**
   * Generates a short-lived signed URL for reading a private tenant-scoped object on Cloudflare R2.
   * Returns null when running in local-disk mode (callers use their local signed proxy route).
   */
  async getSignedReadUrl(
    tenantId: string,
    key: string,
    ttlSeconds = this.defaultSignedUrlTtl,
  ): Promise<string | null> {
    const safeKey = this.assertTenantScopedKey(tenantId, key);
    if (!this.isR2Enabled()) {
      return null;
    }

    const boundedTtl = Math.min(Math.max(ttlSeconds, 60), 3600);
    return getSignedUrl(
      this.s3Client!,
      new GetObjectCommand({
        Bucket: this.bucket!,
        Key: safeKey,
      }),
      { expiresIn: boundedTtl },
    );
  }

  /**
   * Deletes a tenant-scoped object from Cloudflare R2 or local disk.
   */
  async delete(tenantId: string, key: string): Promise<void> {
    const safeKey = this.assertTenantScopedKey(tenantId, key);

    if (this.isR2Enabled()) {
      await this.s3Client!.send(
        new DeleteObjectCommand({
          Bucket: this.bucket!,
          Key: safeKey,
        }),
      );
      return;
    }

    const localPath = path.resolve(this.localRoot, safeKey);
    if (localPath.startsWith(this.localRoot) && fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
    }
  }
}
