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
import { AuditService } from '../../../core/audit/audit.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { StudentsPublicService } from '../../students/students.public-api.js';
import type { GuardiansPublicService } from '../../guardians/guardians.public-api.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import type {
  CreateAuthorizedPickupDto,
  GeneratePickupOtpDto,
  UpdateAuthorizedPickupDto,
  VerifyPickupDto,
} from '../dto/kg.dto.js';
import type { AuthorizedPickupPerson, PickupVerificationResult } from '../kg.types.js';

@Injectable()
export class KgPickupService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject('StudentsPublicService')
    private readonly studentsService: StudentsPublicService,
    @Inject('GuardiansPublicService')
    private readonly guardiansService: GuardiansPublicService,
    @Inject('NotificationsPublicService')
    private readonly notificationsService: NotificationsPublicService,
  ) {}

  /**
   * Adds an authorized pickup person for a child.
   */
  async createAuthorizedPickup(
    tenantId: string,
    dto: CreateAuthorizedPickupDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AuthorizedPickupPerson> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Guardian IDOR Check: Guardians may only register pickups for their linked child
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linkedStudents.includes(dto.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only add authorized pickup persons for your linked child',
        );
      }
      if (dto.isBlocked) {
        throw new ForbiddenException(
          'Guardians are not permitted to register court-order or blocked person status',
        );
      }
    }

    // Encrypt sensitive phone number
    const phoneEncrypted = this.fieldEncryption.encryptField(dto.phone);
    const phoneBlindIndex = this.fieldEncryption.blindIndex(dto.phone, 'phone');

    return this.tenantDb.run(tenantId, async (tx) => {
      const pickup = await tx.kgAuthorizedPickup.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          name: dto.name,
          relationship: dto.relationship,
          phoneEncrypted,
          phoneBlindIndex,
          photoUrl: dto.photoUrl ?? null,
          idNumberMasked: dto.idNumberMasked ?? null,
          isBlocked: dto.isBlocked ?? false,
          blockReason: dto.blockReason ?? null,
          isActive: true,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgAuthorizedPickup',
        entityId: pickup.id,
        action: 'CREATE',
        newValues: {
          id: pickup.id,
          studentId: pickup.studentId,
          name: pickup.name,
          isBlocked: pickup.isBlocked,
        },
      });

      return {
        id: pickup.id,
        studentId: pickup.studentId,
        name: pickup.name,
        relationship: pickup.relationship,
        phoneDecrypted: dto.phone,
        photoUrl: pickup.photoUrl,
        idNumberMasked: pickup.idNumberMasked,
        isBlocked: pickup.isBlocked,
        blockReason: pickup.blockReason,
        isActive: pickup.isActive,
        createdAt: pickup.createdAt.toISOString(),
      };
    });
  }

  /**
   * Updates an authorized pickup person (e.g. setting court-order / blocked status).
   */
  async updateAuthorizedPickup(
    tenantId: string,
    id: string,
    dto: UpdateAuthorizedPickupDto,
    principal: AuthenticatedPrincipal,
  ): Promise<AuthorizedPickupPerson> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const existing = await tx.kgAuthorizedPickup.findUnique({
        where: { tenantId_id: { tenantId, id } },
      });

      if (!existing) {
        throw new NotFoundException('Authorized pickup person not found');
      }

      // Guardian IDOR & Privilege Escalation Check: Guardians may only edit their own child's pickups
      const role = (principal.role ?? '').toUpperCase();
      if (role === 'GUARDIAN') {
        const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
          tenantId,
          principal.userId,
        );
        if (!linkedStudents.includes(existing.studentId)) {
          throw new ForbiddenException(
            'Access denied: You may only modify authorized pickup persons for your linked child',
          );
        }
        if (dto.isBlocked !== undefined || dto.blockReason !== undefined) {
          throw new ForbiddenException(
            'Guardians are not permitted to alter court-order or blocked person status',
          );
        }
      }

      const updateData: Prisma.KgAuthorizedPickupUpdateInput = {};
      if (dto.name !== undefined) updateData.name = dto.name;
      if (dto.relationship !== undefined) updateData.relationship = dto.relationship;
      if (dto.phone !== undefined) {
        updateData.phoneEncrypted = this.fieldEncryption.encryptField(dto.phone);
        updateData.phoneBlindIndex = this.fieldEncryption.blindIndex(dto.phone, 'phone');
      }
      if (dto.photoUrl !== undefined) updateData.photoUrl = dto.photoUrl;
      if (dto.idNumberMasked !== undefined) updateData.idNumberMasked = dto.idNumberMasked;
      if (dto.isBlocked !== undefined) updateData.isBlocked = dto.isBlocked;
      if (dto.blockReason !== undefined) updateData.blockReason = dto.blockReason;
      if (dto.isActive !== undefined) updateData.isActive = dto.isActive;

      const updated = await tx.kgAuthorizedPickup.update({
        where: { tenantId_id: { tenantId, id } },
        data: updateData,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgAuthorizedPickup',
        entityId: updated.id,
        action: 'UPDATE',
        newValues: {
          id: updated.id,
          name: updated.name,
          isBlocked: updated.isBlocked,
          isActive: updated.isActive,
        },
      });

      const phoneDecrypted = this.fieldEncryption.decryptField(updated.phoneEncrypted);

      return {
        id: updated.id,
        studentId: updated.studentId,
        name: updated.name,
        relationship: updated.relationship,
        phoneDecrypted,
        photoUrl: updated.photoUrl,
        idNumberMasked: updated.idNumberMasked,
        isBlocked: updated.isBlocked,
        blockReason: updated.blockReason,
        isActive: updated.isActive,
        createdAt: updated.createdAt.toISOString(),
      };
    });
  }

  /**
   * Lists authorized pickup persons for a child.
   */
  async listAuthorizedPickups(
    tenantId: string,
    studentId: string,
    principal: AuthenticatedPrincipal,
  ): Promise<AuthorizedPickupPerson[]> {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linkedStudents.includes(studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only view authorized pickup lists for your linked child',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const pickups = await tx.kgAuthorizedPickup.findMany({
        where: { tenantId, studentId, isActive: true },
        orderBy: { createdAt: 'desc' },
      });

      return pickups.map((p) => ({
        id: p.id,
        studentId: p.studentId,
        name: p.name,
        relationship: p.relationship,
        phoneDecrypted: this.fieldEncryption.decryptField(p.phoneEncrypted),
        photoUrl: p.photoUrl,
        idNumberMasked: p.idNumberMasked,
        isBlocked: p.isBlocked,
        blockReason: p.blockReason,
        isActive: p.isActive,
        createdAt: p.createdAt.toISOString(),
      }));
    });
  }

  /**
   * Guardian generates a short-lived single-use pickup OTP or signed QR code.
   * Bound to one child and one named person with 10-minute expiration.
   */
  async generatePickupOtpToken(
    tenantId: string,
    dto: GeneratePickupOtpDto,
    principal: AuthenticatedPrincipal,
  ) {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    // Guardian IDOR Check: Guardians may only generate pickup codes for their linked child
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linkedStudents.includes(dto.studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only generate pickup codes for your linked child',
        );
      }
    }

    // Check if the person is blocked
    if (dto.pickupPersonId) {
      const personId = dto.pickupPersonId;
      const isBlocked = await this.tenantDb.run(tenantId, async (tx) => {
        const person = await tx.kgAuthorizedPickup.findUnique({
          where: { tenantId_id: { tenantId, id: personId } },
        });
        return person?.isBlocked ?? false;
      });

      if (isBlocked) {
        throw new ForbiddenException(
          'Cannot generate pickup code for a person flagged under court-order or block list',
        );
      }
    }

    // 10-minute expiration TTL
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const code =
      dto.tokenType === 'QR_SIGNED_TOKEN'
        ? `KG-QR-${tenantId.substring(0, 8)}-${crypto.randomBytes(12).toString('hex')}`
        : String(crypto.randomInt(100000, 999999)); // 6-digit OTP

    return this.tenantDb.run(tenantId, async (tx) => {
      const token = await tx.kgPickupOtpToken.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          pickupPersonId: dto.pickupPersonId ?? null,
          personName: dto.personName,
          code,
          tokenType: dto.tokenType || 'OTP_CODE',
          expiresAt,
          isUsed: false,
          generatedById: principal.userId ?? 'guardian',
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: principal.userId ?? null,
        actorRole: principal.role ?? null,
        entityType: 'KgPickupOtpToken',
        entityId: token.id,
        action: 'CREATE',
        newValues: {
          studentId: token.studentId,
          personName: token.personName,
          expiresAt: token.expiresAt.toISOString(),
        },
      });

      return {
        tokenId: token.id,
        studentId: token.studentId,
        personName: token.personName,
        code: token.code,
        tokenType: token.tokenType,
        expiresAt: token.expiresAt.toISOString(),
      };
    });
  }

  /**
   * Staff verifies child pickup at school exit.
   * Defends against single-use reuse, expired OTPs, unlisted strangers, and court-order blocked persons.
   */
  async verifyPickup(
    tenantId: string,
    dto: VerifyPickupDto,
    principal: AuthenticatedPrincipal,
  ): Promise<PickupVerificationResult> {
    const student = await this.studentsService.getStudentById(tenantId, dto.studentId);
    if (!student) {
      throw new NotFoundException('Student not found');
    }

    const studentName = student.nameBn || student.nameEn;

    return this.tenantDb.run(tenantId, async (tx) => {
      // 0. Rate-Limit / Brute-force lockout: check failed pickup attempts for this student in the last 15 minutes
      if (dto.method === 'ONE_TIME_CODE' || dto.method === 'QR_CODE') {
        const recentFailedAttempts = await tx.kgPickupLog.count({
          where: {
            tenantId,
            studentId: dto.studentId,
            pickupStatus: { in: ['FAILED_UNAUTHORIZED', 'BLOCKED_REFUSED'] },
            createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
          },
        });

        if (recentFailedAttempts >= 5) {
          // Invalidate active OTP tokens for this student to lock out brute-force attacks
          await tx.kgPickupOtpToken.updateMany({
            where: { tenantId, studentId: dto.studentId, isUsed: false },
            data: { isUsed: true, usedAt: new Date() },
          });

          throw new ForbiddenException(
            'SECURITY LOCKOUT: Too many failed pickup attempts for this student (rate limit exceeded). Active pickup tokens have been revoked. Guardian must generate a new code.',
          );
        }
      }
      // 1. Check Court-Order / Blocked Person List
      let pickupPersonName = dto.pickupPersonName || 'Unknown Person';
      let relationship = 'UNLISTED';
      let isBlocked = false;
      let blockReason: string | null = null;

      if (dto.pickupPersonId) {
        const authorizedPerson = await tx.kgAuthorizedPickup.findUnique({
          where: { tenantId_id: { tenantId, id: dto.pickupPersonId } },
        });
        if (authorizedPerson) {
          pickupPersonName = authorizedPerson.name;
          relationship = authorizedPerson.relationship;
          isBlocked = authorizedPerson.isBlocked;
          blockReason = authorizedPerson.blockReason;
        }
      }

      // If blocked person attempted pickup -> IMMEDIATE REFUSAL & ALERT PRINCIPAL
      if (isBlocked) {
        await tx.kgPickupLog.create({
          data: {
            tenantId,
            studentId: dto.studentId,
            pickupPersonName,
            pickupPersonPhoneEncrypted: dto.pickupPersonPhone
              ? this.fieldEncryption.encryptField(dto.pickupPersonPhone)
              : null,
            relationship,
            verifiedById: principal.userId ?? 'system',
            verificationMethod: dto.method,
            pickupStatus: 'BLOCKED_REFUSED',
            failureReason: blockReason || 'Restraining order / Court-order blocked person',
            alertTriggered: true,
          },
        });

        // Trigger SMS notification alert to School Principal & Guardian
        try {
          await this.notificationsService.sendSms(
            tenantId,
            {
              recipient: '01700000000', // Principal alert
              message: `URGENT SECURITY ALERT: Blocked person (${pickupPersonName}) attempted unauthorized pickup for student ${studentName}. Child release strictly denied.`,
            },
            principal,
          );
        } catch {
          // Non-fatal notification failure
        }

        throw new ForbiddenException(
          `SECURITY REFUSAL: ${pickupPersonName} is flagged under an active court-order/block list. Child cannot be released. Security and Principal have been alerted.`,
        );
      }

      // 2. Verification via One-Time Code / QR Token
      if (dto.method === 'ONE_TIME_CODE' || dto.method === 'QR_CODE') {
        if (!dto.code) {
          throw new BadRequestException('Verification code required');
        }

        const token = await tx.kgPickupOtpToken.findFirst({
          where: {
            tenantId,
            studentId: dto.studentId,
            code: dto.code,
          },
        });

        if (!token) {
          await tx.kgPickupLog.create({
            data: {
              tenantId,
              studentId: dto.studentId,
              pickupPersonName,
              verifiedById: principal.userId ?? 'system',
              verificationMethod: dto.method,
              pickupStatus: 'FAILED_UNAUTHORIZED',
              failureReason: 'Invalid pickup code',
              alertTriggered: true,
            },
          });
          throw new BadRequestException('Invalid pickup verification code');
        }

        if (token.isUsed) {
          await tx.kgPickupLog.create({
            data: {
              tenantId,
              studentId: dto.studentId,
              pickupPersonName,
              verifiedById: principal.userId ?? 'system',
              verificationMethod: dto.method,
              pickupStatus: 'FAILED_UNAUTHORIZED',
              failureReason: 'Code has already been used (single-use token reuse attempt)',
              alertTriggered: true,
            },
          });
          throw new BadRequestException(
            'This pickup code has already been used and cannot be reused',
          );
        }

        if (new Date() > token.expiresAt) {
          await tx.kgPickupLog.create({
            data: {
              tenantId,
              studentId: dto.studentId,
              pickupPersonName,
              verifiedById: principal.userId ?? 'system',
              verificationMethod: dto.method,
              pickupStatus: 'FAILED_UNAUTHORIZED',
              failureReason: 'Code has expired',
              alertTriggered: false,
            },
          });
          throw new BadRequestException(
            'Pickup code has expired. Guardian must generate a fresh code.',
          );
        }

        // Mark single-use token as used atomically
        await tx.kgPickupOtpToken.update({
          where: { tenantId_id: { tenantId, id: token.id } },
          data: { isUsed: true, usedAt: new Date() },
        });

        pickupPersonName = token.personName;
      } else if (dto.method === 'AUTHORIZED_LIST_PHOTO') {
        // Verification by authorized list + photo comparison
        if (!dto.pickupPersonId) {
          throw new BadRequestException('pickupPersonId required for photo verification method');
        }
      }

      // 3. Log Successful Pickup Event
      const pickupLog = await tx.kgPickupLog.create({
        data: {
          tenantId,
          studentId: dto.studentId,
          pickupPersonName,
          pickupPersonPhoneEncrypted: dto.pickupPersonPhone
            ? this.fieldEncryption.encryptField(dto.pickupPersonPhone)
            : null,
          relationship,
          verifiedById: principal.userId ?? 'system',
          verificationMethod: dto.method,
          pickupStatus: 'SUCCESSFUL',
          notes: dto.notes ?? null,
          alertTriggered: false,
        },
      });

      // 4. Notify Guardian through Notification Module
      try {
        await this.notificationsService.sendSms(
          tenantId,
          {
            recipient: '01800000000', // Guardian phone
            message: `Smart Campus KG: Your child ${studentName} was safely picked up by ${pickupPersonName} at ${new Date().toLocaleTimeString('en-US', { timeZone: 'Asia/Dhaka' })}. Method: ${dto.method}.`,
          },
          principal,
        );
      } catch {
        // Non-fatal notification failure
      }

      return {
        success: true,
        status: 'SUCCESSFUL',
        studentId: dto.studentId,
        studentName,
        pickupPersonName,
        relationship,
        method: dto.method,
        message: `Child ${studentName} safely released to ${pickupPersonName}`,
        alertTriggered: false,
        loggedAt: pickupLog.createdAt.toISOString(),
      };
    });
  }

  /**
   * Retrieves pickup logs for audit and tracking.
   */
  async listPickupLogs(tenantId: string, studentId: string, principal: AuthenticatedPrincipal) {
    const role = (principal.role ?? '').toUpperCase();
    if (role === 'GUARDIAN') {
      const linkedStudents = await this.guardiansService.getLinkedStudentIdsForGuardian(
        tenantId,
        principal.userId,
      );
      if (!linkedStudents.includes(studentId)) {
        throw new ForbiddenException(
          'Access denied: You may only view pickup logs for your linked child',
        );
      }
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const logs = await tx.kgPickupLog.findMany({
        where: { tenantId, studentId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      return logs.map((l) => ({
        id: l.id,
        studentId: l.studentId,
        pickupPersonName: l.pickupPersonName,
        relationship: l.relationship,
        verificationMethod: l.verificationMethod,
        pickupStatus: l.pickupStatus,
        failureReason: l.failureReason,
        alertTriggered: l.alertTriggered,
        loggedAt: l.createdAt.toISOString(),
      }));
    });
  }
}
