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
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { CipherService } from '../../../core/security/cipher.service.js';
import { StorageService } from '../../../core/storage/storage.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { UploadStaffDocumentDto } from '../dto/document.dto.js';
import type { DocumentDetail, DocumentSignedUrl } from '../hr.types.js';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024; // 10 MB

@Injectable()
export class HrDocumentService {
  private readonly storageRoot: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(CipherService)
    private readonly cipherService: CipherService,
    @Optional()
    @Inject(StorageService)
    private readonly storageService?: StorageService,
  ) {
    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    this.storageRoot = path.resolve(baseRoot, 'uploads');
  }

  private getAppSecret(): string {
    const secret = this.configService.get('jwtAccessSecret');
    return secret ? secret.unwrap() : 'smart-campus-hr-documents-hmac-secret-min-32-chars';
  }

  private getTenantStorageDir(tenantId: string): string {
    const dir = path.join(this.storageRoot, tenantId, 'hr-documents');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  private detectMagicBytes(buffer: Buffer): { mimeType: string; ext: string } | null {
    if (buffer.length < 4) return null;

    // PDF: %PDF (25 50 44 46)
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
      buffer[0] === 0x52 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x46 &&
      buffer[8] === 0x57 &&
      buffer[9] === 0x45 &&
      buffer[10] === 0x42 &&
      buffer[11] === 0x50
    ) {
      return { mimeType: 'image/webp', ext: 'webp' };
    }

    return null;
  }

  async uploadDocument(
    tenantId: string,
    staffProfileId: string,
    dto: UploadStaffDocumentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<DocumentDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      // 1. Verify profile existence
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      // IDOR check: teachers/staff can only upload to own profile
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        if (profile.userId !== principal.userId) {
          throw new ForbiddenException('You cannot upload documents for another employee');
        }
      }

      // 2. Validate client file name (path traversal check)
      const safeBase = path.basename(dto.fileName);
      if (
        safeBase !== dto.fileName ||
        dto.fileName.includes('..') ||
        dto.fileName.includes('/') ||
        dto.fileName.includes('\\')
      ) {
        throw new BadRequestException('Invalid filename path traversal attempt');
      }

      // 3. Decode base64 buffer & verify size
      let buffer: Buffer;
      try {
        buffer = Buffer.from(dto.fileContentBase64, 'base64');
      } catch {
        throw new BadRequestException('Malformed base64 file content');
      }

      if (buffer.length === 0) {
        throw new BadRequestException('Uploaded file is empty');
      }

      if (buffer.length > MAX_DOCUMENT_SIZE) {
        throw new BadRequestException(
          `Uploaded file exceeds 10 MB limit (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`,
        );
      }

      // 4. Inspect magic bytes
      const magic = this.detectMagicBytes(buffer);
      if (!magic) {
        throw new BadRequestException(
          'Invalid file format. Only PDF, PNG, JPG, and WEBP documents are allowed.',
        );
      }

      // 5. Check executable polyglot patterns
      const sample = buffer.subarray(0, 1024).toString('utf8').toLowerCase();
      if (
        sample.includes('<script') ||
        sample.includes('<!doctype html') ||
        sample.includes('<svg') ||
        sample.includes('<?php') ||
        sample.includes('eval(')
      ) {
        throw new BadRequestException('Disallowed file payload: potential script content detected');
      }

      // 6. Optimize & store file (Cloudflare R2 + WebP/PDF optimization when StorageService is available)
      let finalBuffer = buffer;
      let finalMime = magic.mimeType;
      let randomKey: string;
      if (this.storageService) {
        const stored = await this.storageService.upload({
          tenantId,
          category: 'hr-documents',
          buffer,
          optimize: true,
          optimizeOptions: {
            allowedKinds: ['image', 'pdf'],
            maxBytes: MAX_DOCUMENT_SIZE,
            maxWidth: 1600,
            maxHeight: 1600,
            quality: 78,
          },
        });
        randomKey = path.basename(stored.key);
        finalMime = stored.mimeType;
        finalBuffer = (await this.storageService.getBuffer(tenantId, stored.key)).buffer;
      } else {
        randomKey = `${crypto.randomUUID()}.${magic.ext}`;
        const tenantDir = this.getTenantStorageDir(tenantId);
        const targetPath = path.join(tenantDir, randomKey);
        fs.writeFileSync(targetPath, buffer);
      }
      const checksumSha256 = crypto.createHash('sha256').update(finalBuffer).digest('hex');

      // 7. Encrypt sensitive payload metadata (title + filename) using CipherService
      const encryptedPayload = this.cipherService.encrypt(
        JSON.stringify({
          originalName: dto.fileName,
          uploadedBy: principal.userId,
          title: dto.title,
        }),
      );

      const created = await tx.hrDocument.create({
        data: {
          tenantId,
          staffProfileId,
          documentType: dto.documentType,
          title: dto.title,
          fileName: safeBase,
          storageKey: randomKey,
          fileSizeBytes: finalBuffer.length,
          mimeType: finalMime,
          checksumSha256,
          encryptedPayload,
          uploadedById: principal.userId,
        },
      });

      // 8. Access log for initial upload/creation
      await tx.hrDocumentAccessLog.create({
        data: {
          tenantId,
          documentId: created.id,
          staffProfileId,
          actorUserId: principal.userId,
          actorRole: principal.role,
          accessReason: dto.accessReason ?? 'DOCUMENT_UPLOAD',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_DOCUMENT_UPLOADED',
        entityType: 'HrDocument',
        entityId: created.id,
        newValues: {
          documentType: created.documentType,
          title: created.title,
          checksum: checksumSha256,
        },
      });

      return this.mapDocument(created);
    });
  }

  async listDocuments(
    tenantId: string,
    staffProfileId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<DocumentDetail[]> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const profile = await tx.hrStaffProfile.findFirst({
        where: { tenantId, id: staffProfileId },
      });
      if (!profile) {
        throw new NotFoundException('Staff profile not found');
      }

      // IDOR check: teachers/staff can only see own documents
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        if (profile.userId !== principal.userId) {
          throw new ForbiddenException('You are not authorized to view another employee documents');
        }
      }

      const documents = await tx.hrDocument.findMany({
        where: { tenantId, staffProfileId },
        orderBy: { createdAt: 'desc' },
      });

      return documents.map((doc) => this.mapDocument(doc));
    });
  }

  async generateSignedUrl(
    tenantId: string,
    documentId: string,
    principal: AuthenticatedPrincipal,
    accessReason?: string,
  ): Promise<DocumentSignedUrl> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const doc = await tx.hrDocument.findFirst({
        where: { tenantId, id: documentId },
        include: { staffProfile: true },
      });
      if (!doc) {
        throw new NotFoundException('Document not found');
      }

      // IDOR check
      if (['TEACHER', 'STAFF'].includes(principal.role)) {
        if (doc.staffProfile.userId !== principal.userId) {
          throw new ForbiddenException(
            'You are not authorized to access another employee document',
          );
        }
      }

      // 15-minute expiration
      const expiresAt = Date.now() + 15 * 60 * 1000;
      const signature = this.computeHmac(tenantId, documentId, principal.userId, expiresAt);
      const token = `${tenantId}:${principal.userId}:${expiresAt}:${signature}`;

      // Record access intent log
      await tx.hrDocumentAccessLog.create({
        data: {
          tenantId,
          documentId,
          staffProfileId: doc.staffProfileId,
          actorUserId: principal.userId,
          actorRole: principal.role,
          accessReason: accessReason ?? 'SIGNED_URL_REQUESTED',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'HR_DOCUMENT_SIGNED_URL_ISSUED',
        entityType: 'HrDocument',
        entityId: documentId,
        newValues: { expiresAt: new Date(expiresAt).toISOString() },
      });

      return {
        documentId,
        signedUrl: `/api/v1/hr/documents/${documentId}/download?token=${encodeURIComponent(token)}`,
        expiresAt: new Date(expiresAt).toISOString(),
      };
    });
  }

  async verifyAndRetrieveDocument(
    documentId: string,
    token: string,
    ipAddress?: string,
    userAgent?: string,
  ): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
    const parts = token.split(':');
    if (parts.length !== 4) {
      throw new BadRequestException('Malformed document access token');
    }

    const [tenantId, actorUserId, expiresAtStr, signature] = parts as [
      string,
      string,
      string,
      string,
    ];
    if (!tenantId || !actorUserId || !expiresAtStr || !signature) {
      throw new BadRequestException('Malformed document access token components');
    }
    const expiresAt = parseInt(expiresAtStr, 10);

    if (isNaN(expiresAt) || Date.now() > expiresAt) {
      throw new ForbiddenException('Document access token has expired');
    }

    const expectedSignature = this.computeHmac(tenantId, documentId, actorUserId, expiresAt);
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      throw new ForbiddenException('Invalid document access token signature');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const doc = await tx.hrDocument.findFirst({
        where: { tenantId, id: documentId },
      });
      if (!doc) {
        throw new NotFoundException('Document not found');
      }

      // Retrieve file buffer from Cloudflare R2 / StorageService (with local-disk fallback)
      let buffer: Buffer | null = null;
      if (this.storageService) {
        try {
          const obj = await this.storageService.getBuffer(
            tenantId,
            `${tenantId}/hr-documents/${doc.storageKey}`,
          );
          buffer = obj.buffer;
        } catch {
          buffer = null;
        }
      }

      if (!buffer) {
        const tenantDir = this.getTenantStorageDir(tenantId);
        const filePath = path.join(tenantDir, doc.storageKey);
        if (!fs.existsSync(filePath)) {
          throw new NotFoundException('Document file missing on disk');
        }
        buffer = fs.readFileSync(filePath);
      }

      // Verify SHA256 checksum on disk read
      const currentChecksum = crypto.createHash('sha256').update(buffer).digest('hex');
      if (currentChecksum !== doc.checksumSha256) {
        throw new ForbiddenException('Document integrity check failed: file has been modified');
      }

      // Mandatory view logging in hr_document_access_logs
      await tx.hrDocumentAccessLog.create({
        data: {
          tenantId,
          documentId,
          staffProfileId: doc.staffProfileId,
          actorUserId,
          actorRole: 'AUTHORIZED_VIEWER',
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
          accessReason: 'DOCUMENT_RETRIEVAL_DOWNLOAD',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorUserId,
        actorRole: 'AUTHORIZED_VIEWER',
        action: 'HR_DOCUMENT_DOWNLOADED',
        entityType: 'HrDocument',
        entityId: documentId,
      });

      return {
        buffer,
        mimeType: doc.mimeType,
        fileName: doc.fileName,
      };
    });
  }

  private computeHmac(
    tenantId: string,
    documentId: string,
    actorUserId: string,
    expiresAt: number,
  ): string {
    const secret = this.getAppSecret();
    const payload = `${tenantId}:${documentId}:${actorUserId}:${expiresAt}`;
    return crypto.createHmac('sha256', secret).update(payload).digest('hex');
  }

  private mapDocument(doc: {
    id: string;
    tenantId: string;
    staffProfileId: string;
    documentType: DocumentDetail['documentType'];
    title: string;
    fileName: string;
    fileSizeBytes: number;
    mimeType: string;
    checksumSha256: string;
    uploadedById: string;
    createdAt: Date;
  }): DocumentDetail {
    return {
      id: doc.id,
      tenantId: doc.tenantId,
      staffProfileId: doc.staffProfileId,
      documentType: doc.documentType,
      title: doc.title,
      fileName: doc.fileName,
      fileSizeBytes: doc.fileSizeBytes,
      mimeType: doc.mimeType,
      checksumSha256: doc.checksumSha256,
      uploadedById: doc.uploadedById,
      createdAt: doc.createdAt.toISOString(),
    };
  }
}
