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
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import {
  generateSignedMediaUrl,
  scanMediaForMalware,
  stripExifAndGpsMetadata,
  verifySignedMediaUrl,
} from '../utils/kg-media-sanitizer.util.js';
import type {
  CreateClassAlbumDto,
  RecordMediaConsentDto,
  RevokeMediaConsentDto,
  UploadMediaItemDto,
} from '../dto/kg.dto.js';
import type { ClassAlbumDetail, MediaConsentDetail, MediaItemView } from '../kg.types.js';

@Injectable()
export class KgMediaService {
  private readonly signingSecret: string;
  // Private in-memory/simulated tenant storage for uploaded sanitized media payloads
  private static readonly privateStorage = new Map<string, { buffer: Buffer; mimeType: string }>();

  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(ConfigService)
    private readonly config: ConfigService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
  ) {
    const configuredSecret = this.config.get('jwtAccessSecret')?.unwrap();
    this.signingSecret = configuredSecret || 'kg-media-secure-signed-token-secret-2026';
  }

  /**
   * Records explicit media consent for a child.
   */
  async recordMediaConsent(
    tenantId: string,
    dto: RecordMediaConsentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MediaConsentDetail> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const consent = await tx.kgMediaConsent.upsert({
        where: { tenantId_studentId: { tenantId, studentId: dto.studentId } },
        create: {
          tenantId,
          studentId: dto.studentId,
          guardianId: principal.userId ?? null,
          consentGiven: dto.consentGiven,
          consentDate: new Date(),
          revokedAt: null,
          notes: dto.notes ?? null,
          recordedById: principal.userId ?? 'system',
        },
        update: {
          consentGiven: dto.consentGiven,
          consentDate: new Date(),
          revokedAt: dto.consentGiven ? null : new Date(),
          notes: dto.notes ?? null,
          recordedById: principal.userId ?? 'system',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgMediaConsent',
        entityId: consent.id,
        action: 'UPDATE',
        newValues: {
          studentId: dto.studentId,
          consentGiven: dto.consentGiven,
        },
      });

      return {
        studentId: consent.studentId,
        studentName: student.nameBn || student.nameEn,
        consentGiven: consent.consentGiven && !consent.revokedAt,
        consentDate: consent.consentDate.toISOString(),
        revokedAt: consent.revokedAt ? consent.revokedAt.toISOString() : undefined,
        notes: consent.notes,
      };
    });
  }

  /**
   * Revokes media consent for a child immediately hiding them from albums.
   */
  async revokeMediaConsent(
    tenantId: string,
    dto: RevokeMediaConsentDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MediaConsentDetail> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const consent = await tx.kgMediaConsent.upsert({
        where: { tenantId_studentId: { tenantId, studentId: dto.studentId } },
        create: {
          tenantId,
          studentId: dto.studentId,
          guardianId: principal.userId ?? null,
          consentGiven: false,
          consentDate: new Date(),
          revokedAt: new Date(),
          revocationReason: dto.revocationReason,
          recordedById: principal.userId ?? 'system',
        },
        update: {
          consentGiven: false,
          revokedAt: new Date(),
          revocationReason: dto.revocationReason,
        },
      });

      // Automatically untag child from all existing shared media upon consent revocation
      await tx.kgMediaTag.deleteMany({
        where: { tenantId, studentId: dto.studentId },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgMediaConsent',
        entityId: consent.id,
        action: 'UPDATE',
        newValues: {
          studentId: dto.studentId,
          consentGiven: false,
          revokedAt: consent.revokedAt?.toISOString(),
          revocationReason: dto.revocationReason,
        },
      });

      return {
        studentId: consent.studentId,
        studentName: student.nameBn || student.nameEn,
        consentGiven: false,
        consentDate: consent.consentDate.toISOString(),
        revokedAt: consent.revokedAt?.toISOString(),
        revocationReason: consent.revocationReason,
      };
    });
  }

  /**
   * Checks if a child has active, unrevoked media consent.
   */
  async hasActiveMediaConsent(tenantId: string, studentId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const consent = await tx.kgMediaConsent.findUnique({
        where: { tenantId_studentId: { tenantId, studentId } },
      });
      return !!consent && consent.consentGiven && !consent.revokedAt;
    });
  }

  /**
   * Creates a class album for a section.
   */
  async createAlbum(
    tenantId: string,
    dto: CreateClassAlbumDto,
    principal: AuthenticatedPrincipal,
  ): Promise<ClassAlbumDetail> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const album = await tx.kgClassAlbum.create({
        data: {
          tenantId,
          sectionId: dto.sectionId,
          title: dto.title,
          description: dto.description ?? null,
          createdById: principal.userId ?? 'system',
        },
      });

      return {
        id: album.id,
        sectionId: album.sectionId,
        title: album.title,
        description: album.description,
        itemCount: 0,
        createdAt: album.createdAt.toISOString(),
      };
    });
  }

  /**
   * Uploads and sanitizes a media item, enforcing explicit consent for every tagged child.
   */
  async uploadMediaItem(
    tenantId: string,
    dto: UploadMediaItemDto,
    principal: AuthenticatedPrincipal,
  ): Promise<MediaItemView> {
    // 1. Decode raw payload
    let rawBuffer: Buffer;
    try {
      const base64Data = dto.base64Payload.replace(/^data:[^;]+;base64,/, '');
      rawBuffer = Buffer.from(base64Data, 'base64');
    } catch {
      throw new BadRequestException('Invalid base64 payload');
    }

    // 2. Validate Size Ceiling (Max 50MB)
    if (rawBuffer.length > 50 * 1024 * 1024) {
      throw new BadRequestException('Media file exceeds 50MB ceiling');
    }

    // 3. Malware Scan Hook
    const malwareResult = scanMediaForMalware(rawBuffer, dto.mimeType);
    if (!malwareResult.isClean) {
      throw new BadRequestException(`Media rejected by security scanner: ${malwareResult.reason}`);
    }

    // 4. Strip EXIF and GPS metadata
    const sanitizedBuffer = stripExifAndGpsMetadata(rawBuffer, dto.mimeType);

    // 5. Explicit Consent Check: EVERY tagged child MUST have active consent
    if (dto.taggedStudentIds && dto.taggedStudentIds.length > 0) {
      for (const studentId of dto.taggedStudentIds) {
        const hasConsent = await this.hasActiveMediaConsent(tenantId, studentId);
        if (!hasConsent) {
          throw new BadRequestException(
            `Child ${studentId} does not have active guardian media consent and cannot be tagged or published in shared media`,
          );
        }
      }
    }

    // 6. Generate random storage key (tenant-scoped private storage, NO public URL)
    const ext = dto.mimeType.split('/')[1] || 'bin';
    const randomKey = `kg_media_${tenantId}_${crypto.randomUUID()}.${ext}`;

    // Store in private storage
    KgMediaService.privateStorage.set(randomKey, {
      buffer: sanitizedBuffer,
      mimeType: dto.mimeType,
    });

    const sha256Hash = crypto.createHash('sha256').update(sanitizedBuffer).digest('hex');

    return this.tenantDb.run(tenantId, async (tx) => {
      const mediaItem = await tx.kgMediaItem.create({
        data: {
          tenantId,
          albumId: dto.albumId,
          sectionId: dto.sectionId,
          fileStorageKey: randomKey,
          mediaType: dto.mediaType,
          mimeType: dto.mimeType,
          sizeBytes: sanitizedBuffer.length,
          caption: dto.caption ?? null,
          uploadedById: principal.userId ?? 'system',
          sha256Hash,
          isMalwareScanned: true,
        },
      });

      // Create tags
      for (const studentId of dto.taggedStudentIds) {
        await tx.kgMediaTag.create({
          data: {
            tenantId,
            mediaItemId: mediaItem.id,
            studentId,
            taggedById: principal.userId ?? 'system',
          },
        });
      }

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgMediaItem',
        entityId: mediaItem.id,
        action: 'CREATE',
        newValues: {
          id: mediaItem.id,
          albumId: mediaItem.albumId,
          taggedCount: dto.taggedStudentIds.length,
          sizeBytes: sanitizedBuffer.length,
        },
      });

      const { signedUrl, expiresAt } = generateSignedMediaUrl(
        this.signingSecret,
        tenantId,
        mediaItem.id,
        900,
      );

      return {
        id: mediaItem.id,
        albumId: mediaItem.albumId,
        sectionId: mediaItem.sectionId,
        mediaType: mediaItem.mediaType as 'IMAGE' | 'VIDEO',
        mimeType: mediaItem.mimeType,
        sizeBytes: mediaItem.sizeBytes,
        caption: mediaItem.caption,
        taggedStudentIds: dto.taggedStudentIds,
        signedUrl,
        signedUrlExpiresAt: expiresAt,
        createdAt: mediaItem.createdAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves media items for a guardian: only media in which their child is tagged
   * AND currently has active consent.
   */
  async listMediaForGuardian(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
    options?: { ipAddress?: string | undefined; userAgent?: string | undefined } | undefined,
  ): Promise<MediaItemView[]> {
    // 1. Verify guardian is linked to this student
    const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
      tenantId,
      principal.userId,
    );
    if (!linkedStudents.includes(studentId)) {
      throw new ForbiddenException('Access denied: You may only view media for your linked child');
    }

    // 2. Check active consent: If consent is revoked, NO media is visible
    const hasConsent = await this.hasActiveMediaConsent(tenantId, studentId);
    if (!hasConsent) {
      return []; // Immediately hide all media upon consent revocation
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      // Find all media tags for this student
      const tags = await tx.kgMediaTag.findMany({
        where: { tenantId, studentId },
      });

      const mediaItemIds = tags.map((t) => t.mediaItemId);
      if (mediaItemIds.length === 0) return [];

      const mediaItems = await tx.kgMediaItem.findMany({
        where: {
          tenantId,
          id: { in: mediaItemIds },
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      const views: MediaItemView[] = [];

      for (const item of mediaItems) {
        // Log media view
        await tx.kgMediaAccessLog.create({
          data: {
            tenantId,
            mediaItemId: item.id,
            studentId,
            userId: principal.userId ?? 'unknown',
            userRole: principal.role ?? 'GUARDIAN',
            action: 'VIEW',
            ipAddress: options?.ipAddress ?? null,
            userAgent: options?.userAgent ?? null,
          },
        });

        const { signedUrl, expiresAt } = generateSignedMediaUrl(
          this.signingSecret,
          tenantId,
          item.id,
          900,
        );

        views.push({
          id: item.id,
          albumId: item.albumId,
          sectionId: item.sectionId,
          mediaType: item.mediaType as 'IMAGE' | 'VIDEO',
          mimeType: item.mimeType,
          sizeBytes: item.sizeBytes,
          caption: item.caption,
          taggedStudentIds: [studentId],
          signedUrl,
          signedUrlExpiresAt: expiresAt,
          createdAt: item.createdAt.toISOString(),
        });
      }

      return views;
    });
  }

  /**
   * Streams a media file verifying signed URL and logging access.
   */
  async streamMediaFile(
    tenantId: string,
    mediaItemId: string,
    expiresAtEpoch: string,
    signature: string,
    principal: AuthenticatedPrincipal,
    options?: { ipAddress?: string | undefined; userAgent?: string | undefined } | undefined,
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    // 1. Cryptographic validation of signed URL
    const isValid = verifySignedMediaUrl(
      this.signingSecret,
      tenantId,
      mediaItemId,
      expiresAtEpoch,
      signature,
    );
    if (!isValid) {
      throw new ForbiddenException('Invalid or expired media signature');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const mediaItem = await tx.kgMediaItem.findUnique({
        where: { tenantId_id: { tenantId, id: mediaItemId } },
      });

      if (!mediaItem || mediaItem.deletedAt) {
        throw new NotFoundException('Media item not found');
      }

      // If guardian, check child consent and tagging
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'GUARDIAN') {
        const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
        const tags = await tx.kgMediaTag.findMany({
          where: { tenantId, mediaItemId: mediaItem.id },
        });
        const taggedLinked = tags.filter((t) => linkedStudents.includes(t.studentId));
        if (taggedLinked.length === 0) {
          throw new ForbiddenException(
            'Access denied: Your child is not tagged in this media item',
          );
        }

        // Check active consent: EVERY child tagged in this shared photo must currently have active consent
        const allItemTags = await tx.kgMediaTag.findMany({
          where: { tenantId, mediaItemId: mediaItem.id },
        });
        for (const tag of allItemTags) {
          const consent = await tx.kgMediaConsent.findUnique({
            where: { tenantId_studentId: { tenantId, studentId: tag.studentId } },
          });
          if (!consent || !consent.consentGiven || consent.revokedAt) {
            throw new ForbiddenException(
              'Access denied: One or more children in this media item have revoked consent',
            );
          }
        }
      }

      // Audit media view
      await tx.kgMediaAccessLog.create({
        data: {
          tenantId,
          mediaItemId: mediaItem.id,
          userId: principal.userId ?? 'unknown',
          userRole: principal.role ?? 'USER',
          action: 'STREAM',
          ipAddress: options?.ipAddress ?? null,
          userAgent: options?.userAgent ?? null,
        },
      });

      const stored = KgMediaService.privateStorage.get(mediaItem.fileStorageKey);
      if (!stored) {
        throw new NotFoundException('Media binary not found in storage');
      }

      return stored;
    });
  }

  /**
   * Deletion on request: removes file binary and soft deletes database record.
   */
  async deleteMediaItem(
    tenantId: string,
    mediaItemId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<void> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const mediaItem = await tx.kgMediaItem.findUnique({
        where: { tenantId_id: { tenantId, id: mediaItemId } },
      });

      if (!mediaItem) {
        throw new NotFoundException('Media item not found');
      }

      // Remove from private storage
      KgMediaService.privateStorage.delete(mediaItem.fileStorageKey);

      await tx.kgMediaItem.update({
        where: { tenantId_id: { tenantId, id: mediaItemId } },
        data: { deletedAt: new Date() },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgMediaItem',
        entityId: mediaItem.id,
        action: 'DELETE',
        newValues: { id: mediaItem.id, deletedAt: new Date().toISOString() },
      });
    });
  }
}
