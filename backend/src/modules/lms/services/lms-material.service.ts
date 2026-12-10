import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { AuditService } from '../../../core/audit/audit.service.js';
import { ConfigService } from '../../../core/config/config.service.js';
import { StorageService } from '../../../core/storage/storage.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { MAX_ATTACHMENT_SIZE_BYTES, DOWNLOAD_TOKEN_EXPIRATION_MS } from '../lms.constants.js';
import type { UploadLessonAttachmentDto } from '../dto/attachment.dto.js';
import { LmsCourseService } from './lms-course.service.js';

@Injectable()
export class LmsMaterialService {
  private readonly storageRoot: string;

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ConfigService)
    private readonly configService: ConfigService,
    @Inject(LmsCourseService)
    private readonly courseService: LmsCourseService,
    @Optional()
    @Inject(StorageService)
    private readonly storageService?: StorageService,
  ) {
    const baseRoot = process.env.VERCEL ? path.resolve('/tmp', 'smart-campus') : process.cwd();
    this.storageRoot = path.resolve(baseRoot, 'uploads', 'lms');
  }

  private getHmacSecret(): string {
    const secret = this.configService.get('jwtAccessSecret');
    return secret ? secret.unwrap() : 'smart-campus-lms-secure-token-secret-min-32-chars';
  }

  private getTenantStorageDir(tenantId: string): string {
    const dir = path.join(this.storageRoot, tenantId, 'materials');
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  /**
   * Detects file type from magic bytes.
   */
  private detectMagicBytes(buffer: Buffer): { mimeType: string; ext: string } | null {
    if (buffer.length < 4) return null;

    // PDF: %PDF (25 50 44 46)
    if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
      return { mimeType: 'application/pdf', ext: 'pdf' };
    }

    // PNG: 89 50 4E 47
    if (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      return { mimeType: 'image/png', ext: 'png' };
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      return { mimeType: 'image/jpeg', ext: 'jpg' };
    }

    // WEBP: RIFF...WEBP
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

    // ZIP based (DOCX / XLSX / PPTX): PK.. (50 4B 03 04)
    if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04) {
      return { mimeType: 'application/octet-stream', ext: 'bin' };
    }

    return null;
  }

  /**
   * Malware-scan hook to inspect binary headers and payload patterns.
   */
  private async runMalwareScanHook(buffer: Buffer, _fileName: string): Promise<void> {
    // 1. Executable headers: Windows PE (MZ), Linux ELF
    if (buffer.length >= 2 && buffer[0] === 0x4d && buffer[1] === 0x5a) {
      throw new BadRequestException('Malware scan failure: Windows executable format detected');
    }
    if (
      buffer.length >= 4 &&
      buffer[0] === 0x7f &&
      buffer[1] === 0x45 &&
      buffer[2] === 0x4c &&
      buffer[3] === 0x46
    ) {
      throw new BadRequestException('Malware scan failure: ELF binary format detected');
    }

    // 2. Script polyglots
    const sample = buffer.subarray(0, 2048).toString('utf8').toLowerCase();
    if (
      sample.includes('<script') ||
      sample.includes('<!doctype html') ||
      sample.includes('<svg') ||
      sample.includes('<?php') ||
      sample.includes('eval(') ||
      sample.startsWith('#!/')
    ) {
      throw new BadRequestException(
        'Disallowed file payload: potential script or executable detected',
      );
    }
  }

  /**
   * Uploads an educational material attachment to a lesson.
   */
  async uploadAttachment(
    tenantId: string,
    lessonId: string,
    dto: UploadLessonAttachmentDto,
    principal: AuthenticatedPrincipal,
  ) {
    return this.tenantDb.run(tenantId, async (tx) => {
      const lesson = await tx.lmsLesson.findFirst({
        where: { tenantId, id: lessonId },
        include: { course: true },
      });
      if (!lesson) {
        throw new NotFoundException('Lesson not found');
      }

      await this.courseService.assertTeacherCanEditCourse(tx, tenantId, lesson.course, principal);

      // Path traversal check on filename
      const safeBase = path.basename(dto.fileName);
      if (
        safeBase !== dto.fileName ||
        dto.fileName.includes('..') ||
        dto.fileName.includes('/') ||
        dto.fileName.includes('\\')
      ) {
        throw new BadRequestException('Invalid filename: path traversal characters detected');
      }

      // Base64 decode
      let buffer: Buffer;
      try {
        buffer = Buffer.from(dto.fileContentBase64, 'base64');
      } catch {
        throw new BadRequestException('Malformed base64 file content');
      }

      if (buffer.length === 0) {
        throw new BadRequestException('Uploaded file is empty');
      }

      if (buffer.length > MAX_ATTACHMENT_SIZE_BYTES) {
        throw new BadRequestException(
          `Uploaded file exceeds 15 MB limit (${(buffer.length / (1024 * 1024)).toFixed(2)} MB)`,
        );
      }

      // Check magic bytes
      const magic = this.detectMagicBytes(buffer);
      if (!magic) {
        throw new BadRequestException(
          'Disallowed file type. Only PDF, images (PNG, JPG, WEBP), and Office documents are permitted.',
        );
      }

      // Malware scan hook: Inspects signatures and script polyglots
      await this.runMalwareScanHook(buffer, safeBase);

      // Store file (Cloudflare R2 + auto-compression for images/PDFs when StorageService is available)
      const isOptimizable =
        magic.mimeType === 'application/pdf' || magic.mimeType.startsWith('image/');
      let randomKey: string;
      let finalSize = buffer.length;
      let finalMime = magic.mimeType;
      let checksumSha256 = crypto.createHash('sha256').update(buffer).digest('hex');

      if (this.storageService) {
        const stored = await this.storageService.upload({
          tenantId,
          category: 'lms-materials',
          buffer,
          optimize: isOptimizable,
          optimizeOptions: {
            allowedKinds: ['image', 'pdf'],
            maxBytes: MAX_ATTACHMENT_SIZE_BYTES,
            maxWidth: 1600,
            maxHeight: 1600,
            quality: 78,
          },
          mimeType: magic.mimeType,
          ext: magic.ext,
        });
        randomKey = stored.key;
        finalSize = stored.sizeBytes;
        finalMime = stored.mimeType;
        if (stored.sha256) {
          checksumSha256 = stored.sha256;
        }
      } else {
        randomKey = `${crypto.randomUUID()}.${magic.ext}`;
        const tenantDir = this.getTenantStorageDir(tenantId);
        const targetPath = path.join(tenantDir, randomKey);
        fs.writeFileSync(targetPath, buffer);
      }

      const attachment = await tx.lmsLessonAttachment.create({
        data: {
          tenantId,
          lessonId,
          title: dto.title,
          fileName: safeBase,
          storageKey: randomKey,
          fileSizeBytes: finalSize,
          mimeType: finalMime,
          checksumSha256,
          uploadedById: principal.userId,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId,
        actorRole: principal.role,
        action: 'LMS_ATTACHMENT_UPLOADED',
        entityType: 'LmsLessonAttachment',
        entityId: attachment.id,
      });

      return attachment;
    });
  }

  /**
   * Generates a signed, short-lived download token (15 mins) for an attachment.
   */
  async generateDownloadToken(
    tenantId: string,
    attachmentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<{ token: string; expiresAt: number }> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const attachment = await tx.lmsLessonAttachment.findFirst({
        where: { tenantId, id: attachmentId },
        include: {
          lesson: {
            include: { course: true, module: true },
          },
        },
      });

      if (!attachment) {
        throw new NotFoundException('Attachment not found');
      }

      // Verify access to course/lesson
      if (principal.role === 'STUDENT') {
        const student = await tx.student.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!student) throw new ForbiddenException('Student profile not found');

        const isEnrolled = await tx.studentEnrollment.findFirst({
          where: {
            tenantId,
            studentId: student.id,
            sectionId: attachment.lesson.course.sectionId,
            status: 'ACTIVE',
          },
        });
        if (!isEnrolled) {
          throw new ForbiddenException('Access denied: You are not enrolled in this course');
        }

        if (
          attachment.lesson.status !== 'PUBLISHED' ||
          attachment.lesson.course.status !== 'PUBLISHED' ||
          !attachment.lesson.module.isPublished
        ) {
          throw new NotFoundException('Attachment is not available');
        }
      } else if (principal.role === 'GUARDIAN') {
        const guardian = await tx.guardian.findFirst({
          where: { tenantId, userId: principal.userId },
        });
        if (!guardian) throw new ForbiddenException('Guardian profile not found');

        const linked = await tx.studentGuardian.findMany({
          where: { tenantId, guardianId: guardian.id },
          select: { studentId: true },
        });
        const studentIds = linked.map((sg) => sg.studentId);
        const isEnrolled = await tx.studentEnrollment.findFirst({
          where: {
            tenantId,
            studentId: { in: studentIds },
            sectionId: attachment.lesson.course.sectionId,
            status: 'ACTIVE',
          },
        });
        if (!isEnrolled) {
          throw new ForbiddenException(
            'Access denied: None of your children are enrolled in this course',
          );
        }

        if (
          attachment.lesson.status !== 'PUBLISHED' ||
          attachment.lesson.course.status !== 'PUBLISHED' ||
          !attachment.lesson.module.isPublished
        ) {
          throw new NotFoundException('Attachment is not available');
        }
      }

      const expiresAt = Date.now() + DOWNLOAD_TOKEN_EXPIRATION_MS;
      const signature = this.computeHmac(tenantId, attachmentId, principal.userId, expiresAt);
      const token = `${tenantId}:${principal.userId}:${expiresAt}:${signature}`;

      return { token, expiresAt };
    });
  }

  /**
   * Verifies signed token and streams the attachment file.
   */
  async verifyAndRetrieveAttachment(attachmentId: string, token: string) {
    if (!token) {
      throw new BadRequestException('Download token is required');
    }

    const parts = token.split(':');
    if (parts.length !== 4) {
      throw new BadRequestException('Malformed download token');
    }

    const [tenantId, actorUserId, expiresAtStr, signature] = parts as [
      string,
      string,
      string,
      string,
    ];

    if (!tenantId || !actorUserId || !expiresAtStr || !signature) {
      throw new BadRequestException('Malformed download token components');
    }

    const expiresAt = parseInt(expiresAtStr, 10);
    if (isNaN(expiresAt) || Date.now() > expiresAt) {
      throw new ForbiddenException('Download token has expired');
    }

    const expectedSignature = this.computeHmac(tenantId, attachmentId, actorUserId, expiresAt);
    const sigBuf = Buffer.from(signature);
    const expectedBuf = Buffer.from(expectedSignature);
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new ForbiddenException('Invalid download token signature');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const attachment = await tx.lmsLessonAttachment.findFirst({
        where: { tenantId, id: attachmentId },
      });
      if (!attachment) {
        throw new NotFoundException('Attachment not found');
      }

      let buffer: Buffer | null = null;
      let skipLegacyChecksum = false;

      if (this.storageService) {
        const objectKey = attachment.storageKey.includes('/')
          ? attachment.storageKey
          : `${tenantId}/lms-materials/${attachment.storageKey}`;
        try {
          const obj = await this.storageService.getBuffer(tenantId, objectKey);
          buffer = obj.buffer;
          // Legacy uploads prior to storing post-optimization sha256 saved only basename
          if (!attachment.storageKey.includes('/')) {
            skipLegacyChecksum = true;
          }
        } catch {
          buffer = null;
        }
      }

      if (!buffer) {
        const tenantDir = this.getTenantStorageDir(tenantId);
        const filePath = path.join(tenantDir, path.basename(attachment.storageKey));
        if (!fs.existsSync(filePath)) {
          throw new NotFoundException('Attachment file not found in storage');
        }
        buffer = fs.readFileSync(filePath);
      }

      if (!skipLegacyChecksum) {
        const currentChecksum = crypto.createHash('sha256').update(buffer).digest('hex');
        if (currentChecksum !== attachment.checksumSha256) {
          throw new ForbiddenException('File integrity failure: SHA256 checksum mismatch');
        }
      }

      return {
        buffer,
        fileName: attachment.fileName,
        mimeType: attachment.mimeType,
      };
    });
  }

  private computeHmac(
    tenantId: string,
    attachmentId: string,
    actorUserId: string,
    expiresAt: number,
  ): string {
    const secret = this.getHmacSecret();
    return crypto
      .createHmac('sha256', secret)
      .update(`${tenantId}:${attachmentId}:${actorUserId}:${expiresAt}`)
      .digest('hex');
  }
}
