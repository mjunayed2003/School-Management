import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { UploadMessageAttachmentDto } from '../dto/messaging.dto.js';
import type { MessageAttachmentDetail } from '../messaging.types.js';

const MAX_ATTACHMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10MB

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

@Injectable()
export class MessagingAttachmentsService {
  private readonly signingSecret: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
  ) {
    const configuredSecret = this.configService.get('jwtAccessSecret')?.unwrap();
    if (!configuredSecret) {
      throw new Error('JWT_ACCESS_SECRET must be configured for attachment URL signing');
    }
    this.signingSecret = configuredSecret;
  }

  /**
   * Uploads and attaches a file to a message.
   */
  async uploadAttachment(
    tenantId: string,
    messageId: string,
    dto: UploadMessageAttachmentDto,
    _principal: AuthenticatedPrincipal,
  ): Promise<MessageAttachmentDetail> {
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

    if (
      dto.fileSizeBytes > MAX_ATTACHMENT_SIZE_BYTES ||
      buffer.length > MAX_ATTACHMENT_SIZE_BYTES
    ) {
      throw new BadRequestException('Attachment size exceeds 10MB limit');
    }

    if (!this.verifyMagicBytes(buffer, dto.mimeType)) {
      throw new BadRequestException('File contents do not match declared MIME type');
    }

    const randomKey = `msg-att/${tenantId}/${crypto.randomUUID()}`;

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const attachment = await tx.messageAttachment.create({
        data: {
          tenantId,
          messageId,
          fileName: dto.fileName.trim().slice(0, 255),
          storageKey: randomKey,
          fileSize: buffer.length,
          mimeType: dto.mimeType,
        },
      });

      const downloadUrl = this.generateSignedAttachmentUrl(tenantId, attachment.id);

      return {
        id: attachment.id,
        messageId: attachment.messageId,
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

    return `/api/v1/messaging/attachments/${attachmentId}/download?exp=${expiresAt}&sig=${sig}`;
  }

  /**
   * Validates short-lived signature and returns attachment record.
   */
  async streamAttachment(
    tenantId: string,
    attachmentId: string,
    expEpochStr: string,
    sig: string,
  ): Promise<{ fileName: string; mimeType: string; storageKey: string }> {
    const expEpoch = Number.parseInt(expEpochStr, 10);
    if (Number.isNaN(expEpoch) || Math.floor(Date.now() / 1000) > expEpoch) {
      throw new ForbiddenException('Download link has expired. Please refresh the message.');
    }

    const expectedPayload = `${tenantId}:${attachmentId}:${expEpoch}`;
    const expectedSig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(expectedPayload)
      .digest('hex');

    if (
      sig.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))
    ) {
      throw new ForbiddenException('Invalid download link signature.');
    }

    return this.tenantDb.run(tenantId, async (tx: Prisma.TransactionClient) => {
      const att = await tx.messageAttachment.findUnique({
        where: { tenantId_id: { tenantId, id: attachmentId } },
      });

      if (!att) {
        throw new NotFoundException('Attachment not found');
      }

      return {
        fileName: att.fileName,
        mimeType: att.mimeType,
        storageKey: att.storageKey,
      };
    });
  }

  private verifyMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 4) return false;

    // PDF: %PDF- (0x25 0x50 0x44 0x46)
    if (mimeType === 'application/pdf') {
      return buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46;
    }

    // JPEG: 0xFF 0xD8 0xFF
    if (mimeType === 'image/jpeg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    // PNG: 0x89 0x50 0x4E 0x47
    if (mimeType === 'image/png') {
      return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
    }

    // DOCX / XLSX: ZIP magic bytes (PK\x03\x04)
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      return buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
    }

    return false;
  }
}
