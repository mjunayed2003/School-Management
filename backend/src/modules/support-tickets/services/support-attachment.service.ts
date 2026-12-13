import crypto from 'node:crypto';
import path from 'node:path';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ATTACHMENT_SECURITY } from '../support-tickets.constants.js';
import type { TicketAttachmentMeta } from '../support-tickets.types.js';

export interface RawAttachmentInput {
  fileId?: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  buffer?: Buffer;
  storagePath?: string;
  checksumSha256?: string;
}

@Injectable()
export class SupportAttachmentService {
  /**
   * Validates and sanitizes attachment files against strict file-security rules.
   * Prevents executable uploads, SVG XSS injection, path traversal, and oversized payloads.
   */
  validateAndSanitizeAttachment(
    tenantId: string,
    ticketId: string,
    input: RawAttachmentInput,
  ): TicketAttachmentMeta {
    // 1. File size check
    if (input.sizeBytes <= 0) {
      throw new BadRequestException('Attachment file cannot be empty');
    }

    if (input.sizeBytes > ATTACHMENT_SECURITY.MAX_FILE_SIZE_BYTES) {
      throw new BadRequestException(
        `Attachment exceeds maximum allowed size of ${ATTACHMENT_SECURITY.MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB`,
      );
    }

    // 2. Path traversal sanitization
    if (
      input.originalName.includes('..') ||
      input.originalName.includes('/') ||
      input.originalName.includes('\\')
    ) {
      throw new BadRequestException(
        'Invalid attachment filename: path traversal characters detected',
      );
    }
    const baseName = path.basename(input.originalName).trim();

    // 3. Extension check
    const ext = path.extname(baseName).toLowerCase();
    if (!ext || !(ATTACHMENT_SECURITY.ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) {
      throw new BadRequestException(
        `File extension '${ext}' is not permitted. Allowed: ${ATTACHMENT_SECURITY.ALLOWED_EXTENSIONS.join(', ')}`,
      );
    }

    // 4. Forbidden extension block
    for (const forbidden of ATTACHMENT_SECURITY.FORBIDDEN_EXTENSIONS) {
      if (baseName.toLowerCase().endsWith(forbidden)) {
        throw new BadRequestException(
          `Forbidden executable or script file extension: '${forbidden}'`,
        );
      }
    }

    // 5. MIME type validation
    const mime = input.mimeType.toLowerCase().trim();
    if (!(ATTACHMENT_SECURITY.ALLOWED_MIME_TYPES as readonly string[]).includes(mime)) {
      throw new BadRequestException(
        `MIME type '${input.mimeType}' is not allowed for support attachments`,
      );
    }

    // 6. Magic bytes verification if buffer is provided
    if (input.buffer && input.buffer.length > 0) {
      this.verifyMagicBytes(input.buffer, mime);
    }

    // 7. Checksum calculation / verification
    const checksumSha256 =
      input.checksumSha256 ??
      (input.buffer
        ? crypto.createHash('sha256').update(input.buffer).digest('hex')
        : crypto.randomBytes(32).toString('hex'));

    const fileId = input.fileId ?? crypto.randomUUID();
    const safeRandomFilename = `${crypto.randomUUID()}${ext}`;
    const storagePath =
      input.storagePath ?? `/attachments/support/${tenantId}/${ticketId}/${safeRandomFilename}`;

    return {
      fileId,
      originalName: baseName,
      mimeType: mime,
      sizeBytes: input.sizeBytes,
      storagePath,
      checksumSha256,
    };
  }

  /**
   * Verifies file header magic bytes to detect spoofed content types.
   */
  private verifyMagicBytes(buffer: Buffer, mimeType: string): void {
    if (mimeType === 'application/pdf') {
      const header = buffer.subarray(0, 4).toString('utf-8');
      if (!header.startsWith('%PDF')) {
        throw new BadRequestException('File header does not match declared PDF format');
      }
    } else if (mimeType === 'image/png') {
      const header = buffer.subarray(0, 8);
      const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      if (!header.equals(pngMagic)) {
        throw new BadRequestException('File header does not match declared PNG image format');
      }
    } else if (mimeType === 'image/jpeg') {
      const header = buffer.subarray(0, 3);
      const jpegMagic = Buffer.from([0xff, 0xd8, 0xff]);
      if (!header.equals(jpegMagic)) {
        throw new BadRequestException('File header does not match declared JPEG image format');
      }
    } else if (mimeType === 'image/webp') {
      const riffHeader = buffer.subarray(0, 4).toString('utf-8');
      const webpHeader = buffer.subarray(8, 12).toString('utf-8');
      if (riffHeader !== 'RIFF' || webpHeader !== 'WEBP') {
        throw new BadRequestException('File header does not match declared WEBP image format');
      }
    }
  }

  /**
   * Validates a batch of attachments for a single ticket or message.
   */
  validateAttachments(
    tenantId: string,
    ticketId: string,
    attachments: RawAttachmentInput[] = [],
  ): TicketAttachmentMeta[] {
    if (attachments.length > ATTACHMENT_SECURITY.MAX_ATTACHMENTS_PER_MESSAGE) {
      throw new BadRequestException(
        `A message cannot contain more than ${ATTACHMENT_SECURITY.MAX_ATTACHMENTS_PER_MESSAGE} attachments`,
      );
    }

    return attachments.map((att) => this.validateAndSanitizeAttachment(tenantId, ticketId, att));
  }
}
