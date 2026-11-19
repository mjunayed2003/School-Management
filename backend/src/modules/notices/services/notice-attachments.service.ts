import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { NoticeAttachmentDetail } from '../notices.types.js';
import type { UploadNoticeAttachmentDto } from '../dto/notices.dto.js';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // xlsx
]);

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

@Injectable()
export class NoticeAttachmentsService {
  private readonly signingSecret: string;
  // In-memory or simulated file store for attachment payloads (keyed by storageKey)
  private readonly fileStorage = new Map<string, Buffer>();

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
  ) {
    const configuredSecret = this.configService.get('jwtAccessSecret')?.unwrap();
    this.signingSecret =
      configuredSecret || 'fallback-notices-attachment-signing-secret-32-chars-min!';
  }

  /**
   * Uploads and attaches a document to a notice.
   */
  async uploadAttachment(
    tenantId: string,
    noticeId: string,
    dto: UploadNoticeAttachmentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<NoticeAttachmentDetail> {
    if (!ALLOWED_MIME_TYPES.has(dto.mimeType)) {
      throw new BadRequestException(
        `Invalid attachment type: ${dto.mimeType}. Allowed: PDF, JPEG, PNG, DOCX, XLSX.`,
      );
    }

    let buffer: Buffer;
    try {
      const base64Data = dto.base64Payload.replace(/^data:[^;]+;base64,/, '');
      buffer = Buffer.from(base64Data, 'base64');
    } catch {
      throw new BadRequestException('Invalid base64 payload');
    }

    const declaredSize = dto.fileSizeBytes ?? buffer.length;
    if (declaredSize > MAX_ATTACHMENT_SIZE_BYTES || buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
      throw new BadRequestException('Attachment size exceeds 10MB limit');
    }

    // Magic bytes verification
    if (!this.verifyMagicBytes(buffer, dto.mimeType)) {
      throw new BadRequestException('File contents do not match declared MIME type');
    }

    // Determine extension
    const ext = this.getExtensionForMime(dto.mimeType);
    const randomKey = `notices/${tenantId}/${crypto.randomUUID()}.${ext}`;

    // Store in tenant-scoped storage
    this.fileStorage.set(randomKey, buffer);

    return this.tenantDb.run(tenantId, async (tx) => {
      const notice = await tx.notice.findUnique({
        where: { tenantId_id: { tenantId, id: noticeId } },
      });

      if (!notice) {
        throw new NotFoundException('Notice not found');
      }

      const attachment = await tx.noticeAttachment.create({
        data: {
          tenantId,
          noticeId,
          fileName: dto.fileName.trim().slice(0, 255),
          storageKey: randomKey,
          fileSize: buffer.length,
          mimeType: dto.mimeType,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'NoticeAttachment',
        entityId: attachment.id,
        action: 'CREATE',
        newValues: { fileName: attachment.fileName, size: attachment.fileSize },
      });

      const downloadUrl = this.generateSignedAttachmentUrl(tenantId, attachment.id, 900);

      return {
        id: attachment.id,
        noticeId: attachment.noticeId,
        fileName: attachment.fileName,
        fileSize: attachment.fileSize,
        mimeType: attachment.mimeType,
        downloadUrl,
        createdAt: attachment.createdAt.toISOString(),
      };
    });
  }

  /**
   * Generates a signed short-lived download URL (valid for 15 minutes / 900 seconds).
   */
  generateSignedAttachmentUrl(tenantId: string, attachmentId: string, ttlSeconds = 900): string {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const payload = `${tenantId}:${attachmentId}:${expiresAt}`;
    const sig = crypto.createHmac('sha256', this.signingSecret).update(payload).digest('hex');

    return `/api/v1/notices/attachments/${attachmentId}/download?exp=${expiresAt}&sig=${sig}`;
  }

  /**
   * Validates short-lived signature and returns the binary stream.
   */
  async streamAttachment(
    tenantId: string,
    attachmentId: string,
    expEpochStr: string,
    sig: string,
  ): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
    const expEpoch = Number.parseInt(expEpochStr, 10);
    if (Number.isNaN(expEpoch) || Math.floor(Date.now() / 1000) > expEpoch) {
      throw new ForbiddenException('Download link has expired. Please refresh the notice.');
    }

    const expectedPayload = `${tenantId}:${attachmentId}:${expEpoch}`;
    const expectedSig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(expectedPayload)
      .digest('hex');

    const sigBuf = Buffer.from(sig, 'hex');
    const expectedBuf = Buffer.from(expectedSig, 'hex');

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenException('Invalid attachment signature');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const att = await tx.noticeAttachment.findUnique({
        where: { tenantId_id: { tenantId, id: attachmentId } },
      });

      if (!att) {
        throw new NotFoundException('Attachment not found');
      }

      const buffer = this.fileStorage.get(att.storageKey);
      if (!buffer) {
        throw new NotFoundException('Attachment file not found in storage');
      }

      return {
        buffer,
        fileName: att.fileName,
        mimeType: att.mimeType,
      };
    });
  }

  private verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 4) return false;

    if (mimeType === 'application/pdf') {
      return buffer.subarray(0, 4).toString('ascii') === '%PDF';
    }
    if (mimeType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      // ZIP archive header for OOXML: PK\x03\x04
      return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    }

    return false;
  }

  private getExtensionForMime(mimeType: string): string {
    switch (mimeType) {
      case 'application/pdf':
        return 'pdf';
      case 'image/jpeg':
        return 'jpg';
      case 'image/png':
        return 'png';
      case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        return 'docx';
      case 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
        return 'xlsx';
      default:
        return 'bin';
    }
  }
}
