import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InstitutionType, PlanTier, type Prisma, TenantApplicationStatus } from '@prisma/client';
import { PLATFORM_TENANT_ID } from '@smart-campus/shared';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import { OnboardingPublicApi } from '../../onboarding/onboarding.public-api.js';
import type { SubscriptionsPublicService } from '../../subscriptions/subscriptions.public-api.js';
import type { CaptchaAdapter } from '../adapters/captcha.adapter.js';
import type {
  AddApplicationNoteDto,
  AddToBlocklistDto,
  BulkMarkSpamDto,
  ListApplicationsQueryDto,
  UpdateApplicationStatusDto,
} from '../dto/platform-application.dto.js';
import type { SubmitApplicationDto } from '../dto/submit-application.dto.js';
import {
  APPLICATION_AUDIT_ACTIONS,
  TENANT_APPLICATION_CONSTANTS,
} from '../tenant-applications.constants.js';

@Injectable()
export class TenantApplicationsService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption: FieldEncryptionService,
    @Inject('NotificationsPublicService')
    private readonly notificationsPublicService: NotificationsPublicService,
    @Inject(OnboardingPublicApi)
    private readonly onboardingPublicApi: OnboardingPublicApi,
    @Inject('SubscriptionsPublicService')
    private readonly subscriptionsPublicService: SubscriptionsPublicService,
    @Inject('CaptchaAdapter')
    private readonly captchaAdapter: CaptchaAdapter,
  ) {}

  /**
   * Public submission of a new tenant application.
   * Enforces honeypot, anti-bot CAPTCHA, blocklist checks, duplicate suppression,
   * field-level encryption, blind indexing, and INSERT-only restricted DB function.
   * Returns generic success message that never reveals existing records.
   */
  async submitApplication(
    dto: Omit<SubmitApplicationDto, 'institutionTypes'> & {
      institutionTypes?: SubmitApplicationDto['institutionTypes'];
    },
    clientIp: string,
  ): Promise<{ success: boolean; message: string }> {
    // 1. Anti-bot Honeypot check: if websiteUrl is populated, silently drop
    if (dto.websiteUrl && dto.websiteUrl.trim().length > 0) {
      appLogger.warn({ clientIp }, '[TenantApplications] Honeypot triggered by bot submission');
      return { success: true, message: TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE };
    }

    // 2. Anti-bot CAPTCHA token verification
    const isCaptchaValid = await this.captchaAdapter.verifyToken(dto.captchaToken, clientIp);
    if (!isCaptchaValid) {
      throw new BadRequestException('Anti-bot CAPTCHA verification failed. Please try again.');
    }

    // 3. Normalize values
    const normalizedEmail = dto.email.trim().toLowerCase();
    const normalizedPhone = dto.phone.trim();
    const ipHash = crypto
      .createHash('sha256')
      .update(clientIp || '127.0.0.1')
      .digest('hex');

    // 4. Compute Blind Indexes
    const emailBidx = this.fieldEncryption.blindIndex(normalizedEmail, 'email');
    const phoneBidx = this.fieldEncryption.blindIndex(normalizedPhone, 'phone');

    // 5. Validate preferred plan against active subscription plans
    const activePlans = await this.subscriptionsPublicService.getActivePlans();
    const planMatched = activePlans.some(
      (p) => p.code.toUpperCase() === dto.preferredPlan.toUpperCase(),
    );
    if (!planMatched) {
      throw new BadRequestException(
        `Preferred plan '${dto.preferredPlan}' is not an active subscription plan`,
      );
    }

    return this.tenantDb.runPlatform(
      { actorId: 'public_applicant', reason: 'Public tenant application submission' },
      async (tx) => {
        // 6. Blocklist check: email blind index, phone blind index, or source IP hash
        const isBlocked = await tx.tenantApplicationBlocklist.findFirst({
          where: {
            OR: [
              { type: 'EMAIL_HASH', valueHash: emailBidx },
              { type: 'PHONE_HASH', valueHash: phoneBidx },
              { type: 'IP_HASH', valueHash: ipHash },
            ],
          },
        });

        if (isBlocked) {
          appLogger.warn(
            { blocklistType: isBlocked.type, clientIpHash: ipHash },
            '[TenantApplications] Submission dropped due to blocklist match',
          );
          // Return generic success without recording
          return { success: true, message: TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE };
        }

        // 7. Duplicate detection within 24-hour window (active applications for the same institution only)
        const cutoffDate = new Date(
          Date.now() - TENANT_APPLICATION_CONSTANTS.DUPLICATE_WINDOW_HOURS * 60 * 60 * 1000,
        );

        const existingRecent = await tx.tenantApplication.findFirst({
          where: {
            status: {
              in: [TenantApplicationStatus.PENDING, TenantApplicationStatus.CONTACTED],
            },
            createdAt: { gte: cutoffDate },
            OR: [
              { nameEn: { equals: dto.nameEn, mode: 'insensitive' } },
              { nameBn: { equals: dto.nameBn, mode: 'insensitive' } },
            ],
          },
          select: { id: true, status: true },
        });

        if (existingRecent) {
          appLogger.warn(
            { applicationId: existingRecent.id, matchedStatus: existingRecent.status },
            '[TenantApplications] Active duplicate application detected within window - suppressing duplicate creation',
          );
          return { success: true, message: TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE };
        }

        // 8. Field-level encryption for sensitive PII
        const contactEmailEncrypted = this.fieldEncryption.encryptField(normalizedEmail);
        const contactPhoneEncrypted = this.fieldEncryption.encryptField(normalizedPhone);

        // Map institution types (deduplicated; primary institutionType is the first selected)
        const rawTypes =
          dto.institutionTypes && dto.institutionTypes.length > 0
            ? dto.institutionTypes
            : [dto.institutionType];
        const mappedInstitutionTypes = Array.from(
          new Set(rawTypes.map((t) => t.toUpperCase() as InstitutionType)),
        );
        const mappedInstitutionType =
          (dto.institutionType?.toUpperCase() as InstitutionType) || mappedInstitutionTypes[0]!;

        // 9. Restricted INSERT via Security Definer Function (INSERT-only protection)
        const result = await tx.$queryRaw<Array<{ submit_tenant_application: string }>>`
          SELECT submit_tenant_application(
            ${dto.nameBn},
            ${dto.nameEn},
            ${mappedInstitutionType}::"InstitutionType",
            ${dto.district},
            ${dto.address ?? null},
            ${dto.studentCountEstimate},
            ${dto.contactName},
            ${dto.contactRole},
            ${contactPhoneEncrypted},
            ${phoneBidx},
            ${contactEmailEncrypted},
            ${emailBidx},
            ${dto.preferredPlan.toUpperCase()},
            ${dto.message ?? null},
            ${TENANT_APPLICATION_CONSTANTS.CURRENT_CONSENT_VERSION},
            ${ipHash},
            ${mappedInstitutionTypes}::"InstitutionType"[]
          )
        `;

        const newApplicationId = result[0]?.submit_tenant_application;

        // 10. Audit log (tenantId is nil UUID for platform operations)
        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          action: APPLICATION_AUDIT_ACTIONS.SUBMITTED,
          entityType: 'TenantApplication',
          entityId: newApplicationId ?? 'UNKNOWN',
          newValues: {
            nameEn: dto.nameEn,
            institutionType: mappedInstitutionType,
            institutionTypes: mappedInstitutionTypes,
            district: dto.district,
            studentCountEstimate: dto.studentCountEstimate,
            preferredPlan: dto.preferredPlan,
            consentVersion: TENANT_APPLICATION_CONSTANTS.CURRENT_CONSENT_VERSION,
          },
        });

        // 11. Platform team notification (No PII)
        await this.notificationsPublicService.sendPlatformAlert({
          subject: `New Tenant Application: ${dto.nameEn}`,
          message: `A new application has been submitted by "${dto.nameEn}" (${mappedInstitutionTypes.join(', ')}) in ${dto.district}. Estimated student count: ${dto.studentCountEstimate}. Preferred plan: ${dto.preferredPlan}. Please review in the Platform Admin Console.`,
        });

        return {
          success: true,
          message: TENANT_APPLICATION_CONSTANTS.GENERIC_SUCCESS_MESSAGE,
        };
      },
    );
  }

  /**
   * Retrieves active subscription plans and pricing directly from the database plans table.
   */
  async getPublicPlans() {
    return this.subscriptionsPublicService.getActivePlans();
  }

  /**
   * Platform: List applications with pagination and filters.
   */
  async listApplications(actorId: string, query: ListApplicationsQueryDto) {
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 20, 100);
    const skip = (page - 1) * limit;

    return this.tenantDb.runPlatform(
      { actorId, reason: 'Platform: List tenant applications' },
      async (tx) => {
        const where: Prisma.TenantApplicationWhereInput = {};

        if (query.status) {
          where.status = query.status as TenantApplicationStatus;
        }

        if (query.institutionType) {
          const requestedType = query.institutionType.toUpperCase() as InstitutionType;
          where.AND = [
            ...(Array.isArray(where.AND) ? where.AND : []),
            {
              OR: [
                { institutionType: requestedType },
                { institutionTypes: { has: requestedType } },
              ],
            },
          ];
        }

        if (query.from || query.to) {
          where.createdAt = {};
          if (query.from) where.createdAt.gte = new Date(query.from);
          if (query.to) where.createdAt.lte = new Date(query.to);
        }

        if (query.search) {
          const s = query.search.trim();
          where.OR = [
            { nameEn: { contains: s, mode: 'insensitive' } },
            { nameBn: { contains: s, mode: 'insensitive' } },
            { district: { contains: s, mode: 'insensitive' } },
          ];
        }

        const [items, total] = await Promise.all([
          tx.tenantApplication.findMany({
            where,
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              status: true,
              nameBn: true,
              nameEn: true,
              institutionType: true,
              institutionTypes: true,
              district: true,
              studentCountEstimate: true,
              contactName: true,
              contactRole: true,
              preferredPlan: true,
              consentVersion: true,
              reviewedBy: true,
              reviewedAt: true,
              tenantId: true,
              rejectionReason: true,
              createdAt: true,
              updatedAt: true,
            },
          }),
          tx.tenantApplication.count({ where }),
        ]);

        return {
          items,
          pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
          },
        };
      },
    );
  }

  /**
   * Platform: Get single application details with decrypted contact info and notes.
   */
  async getApplicationById(actorId: string, id: string) {
    return this.tenantDb.runPlatform(
      { actorId, reason: `Platform: View tenant application ${id}` },
      async (tx) => {
        const application = await tx.tenantApplication.findUnique({
          where: { id },
          include: {
            notes: {
              orderBy: { createdAt: 'asc' },
            },
          },
        });

        if (!application) {
          throw new NotFoundException(`Tenant application '${id}' not found`);
        }

        // Decrypt contact PII for authorized super-admin review
        let contactPhone = '[ENCRYPTED]';
        let contactEmail = '[ENCRYPTED]';
        try {
          contactPhone = this.fieldEncryption.decryptField(application.contactPhoneEncrypted);
        } catch {
          contactPhone = '[DECRYPTION_FAILED]';
        }

        try {
          contactEmail = this.fieldEncryption.decryptField(application.contactEmailEncrypted);
        } catch {
          contactEmail = '[DECRYPTION_FAILED]';
        }

        return {
          ...application,
          contactPhone,
          contactEmail,
          // Hide raw encrypted strings and blind indexes from response
          contactPhoneEncrypted: undefined,
          contactPhoneBidx: undefined,
          contactEmailEncrypted: undefined,
          contactEmailBidx: undefined,
          sourceIpHash: undefined,
        };
      },
    );
  }

  /**
   * Platform: Add internal review note to an application.
   */
  async addNote(
    actorId: string,
    authorName: string,
    applicationId: string,
    dto: AddApplicationNoteDto,
  ) {
    return this.tenantDb.runPlatform(
      { actorId, reason: `Platform: Add note to application ${applicationId}` },
      async (tx) => {
        const app = await tx.tenantApplication.findUnique({ where: { id: applicationId } });
        if (!app) {
          throw new NotFoundException(`Tenant application '${applicationId}' not found`);
        }

        const note = await tx.tenantApplicationNote.create({
          data: {
            applicationId,
            authorId: actorId,
            authorName,
            content: dto.content,
          },
        });

        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          userId: actorId,
          action: APPLICATION_AUDIT_ACTIONS.NOTE_ADDED,
          entityType: 'TenantApplicationNote',
          entityId: note.id,
          newValues: { applicationId, authorName },
        });

        return note;
      },
    );
  }

  /**
   * Platform: Update application status.
   * If APPROVED: invokes existing onboarding provisioning flow in trial state, creates principal invitation (forced 2FA), links tenantId.
   * If REJECTED: requires rejectionReason.
   * Audited.
   */
  async updateStatus(actorId: string, id: string, dto: UpdateApplicationStatusDto) {
    return this.tenantDb.runPlatform(
      { actorId, reason: `Platform: Update status of application ${id} to ${dto.status}` },
      async (tx) => {
        const application = await tx.tenantApplication.findUnique({ where: { id } });
        if (!application) {
          throw new NotFoundException(`Tenant application '${id}' not found`);
        }

        if (
          dto.status === 'REJECTED' &&
          (!dto.rejectionReason || dto.rejectionReason.trim().length < 3)
        ) {
          throw new BadRequestException(
            'A non-empty rejection reason is required when rejecting an application',
          );
        }

        let provisionResult: { tenantId?: string } | null = null;

        // Approving: Trigger onboarding provisioning flow in TRIAL state
        if (dto.status === 'APPROVED') {
          if (application.status === TenantApplicationStatus.APPROVED) {
            throw new ConflictException('Application has already been approved and provisioned');
          }

          // Decrypt principal contact information
          const contactEmail = this.fieldEncryption.decryptField(application.contactEmailEncrypted);
          const contactPhone = this.fieldEncryption.decryptField(application.contactPhoneEncrypted);

          // Subdomain resolution: either provided or derived from nameEn
          const subdomain =
            dto.subdomain ||
            application.nameEn
              .toLowerCase()
              .replace(/[^a-z0-9]/g, '-')
              .replace(/-+/g, '-')
              .replace(/^-|-$/g, '')
              .slice(0, 30) ||
            `campus-${application.id.slice(0, 8)}`;

          // Plan tier resolution
          let planTier: PlanTier = PlanTier.STANDARD;
          if (application.preferredPlan.toUpperCase() === 'BASIC') {
            planTier = PlanTier.BASIC;
          } else if (application.preferredPlan.toUpperCase() === 'PREMIUM') {
            planTier = PlanTier.PREMIUM;
          }

          provisionResult = await this.onboardingPublicApi.provisionTenant(actorId, {
            name: application.nameEn,
            nameBn: application.nameBn,
            subdomain,
            type: application.institutionType,
            plan: planTier,
            contactEmail,
            contactPhone,
            principalName: application.contactName,
            principalEmail: contactEmail,
            principalPhone: contactPhone,
            isDemo: false,
          });
        }

        const updated = await tx.tenantApplication.update({
          where: { id },
          data: {
            status: dto.status as TenantApplicationStatus,
            rejectionReason:
              dto.status === 'REJECTED' ? dto.rejectionReason : application.rejectionReason,
            reviewedBy: actorId,
            reviewedAt: new Date(),
            tenantId: provisionResult?.tenantId ?? application.tenantId,
          },
        });

        // Add note if provided
        if (dto.note) {
          await tx.tenantApplicationNote.create({
            data: {
              applicationId: id,
              authorId: actorId,
              authorName: 'Platform Operator',
              content: dto.note,
            },
          });
        }

        // Record audit
        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          userId: actorId,
          action: APPLICATION_AUDIT_ACTIONS.STATUS_UPDATED,
          entityType: 'TenantApplication',
          entityId: id,
          oldValues: { status: application.status },
          newValues: {
            status: dto.status,
            rejectionReason: dto.rejectionReason,
            tenantId: provisionResult?.tenantId,
          },
        });

        return {
          application: updated,
          provisionResult,
        };
      },
    );
  }

  /**
   * Platform: Bulk mark applications as spam.
   */
  async bulkMarkSpam(actorId: string, dto: BulkMarkSpamDto) {
    return this.tenantDb.runPlatform(
      { actorId, reason: 'Platform: Bulk mark applications as spam' },
      async (tx) => {
        const result = await tx.tenantApplication.updateMany({
          where: { id: { in: dto.applicationIds } },
          data: {
            status: TenantApplicationStatus.SPAM,
            reviewedBy: actorId,
            reviewedAt: new Date(),
          },
        });

        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          userId: actorId,
          action: APPLICATION_AUDIT_ACTIONS.BULK_SPAM,
          entityType: 'TenantApplication',
          entityId: 'BATCH',
          newValues: {
            applicationIds: dto.applicationIds,
            affectedCount: result.count,
            reason: dto.reason,
          },
        });

        return {
          affectedCount: result.count,
        };
      },
    );
  }

  /**
   * Platform: Add an entry to the application blocklist.
   */
  async addToBlocklist(actorId: string, dto: AddToBlocklistDto) {
    let valueHash: string;
    const trimmedValue = dto.value.trim();

    if (dto.type === 'EMAIL_HASH') {
      valueHash = this.fieldEncryption.blindIndex(trimmedValue.toLowerCase(), 'email');
    } else if (dto.type === 'PHONE_HASH') {
      valueHash = this.fieldEncryption.blindIndex(trimmedValue, 'phone');
    } else {
      valueHash = crypto.createHash('sha256').update(trimmedValue).digest('hex');
    }

    return this.tenantDb.runPlatform(
      { actorId, reason: `Platform: Add ${dto.type} to blocklist` },
      async (tx) => {
        const entry = await tx.tenantApplicationBlocklist.upsert({
          where: { valueHash },
          create: {
            type: dto.type,
            valueHash,
            reason: dto.reason,
          },
          update: {
            reason: dto.reason,
          },
        });

        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          userId: actorId,
          action: APPLICATION_AUDIT_ACTIONS.BLOCKLIST_ADDED,
          entityType: 'TenantApplicationBlocklist',
          entityId: entry.id,
          newValues: { type: dto.type, reason: dto.reason },
        });

        return entry;
      },
    );
  }

  /**
   * Platform: List blocklist entries.
   */
  async listBlocklist(actorId: string, page = 1, limit = 20) {
    const take = Math.min(limit, 100);
    const skip = (page - 1) * take;

    return this.tenantDb.runPlatform(
      { actorId, reason: 'Platform: List blocklist entries' },
      async (tx) => {
        const [items, total] = await Promise.all([
          tx.tenantApplicationBlocklist.findMany({
            skip,
            take,
            orderBy: { createdAt: 'desc' },
          }),
          tx.tenantApplicationBlocklist.count(),
        ]);

        return {
          items,
          pagination: {
            page,
            limit: take,
            total,
            totalPages: Math.ceil(total / take),
          },
        };
      },
    );
  }

  /**
   * Platform: Remove an entry from the blocklist.
   */
  async removeFromBlocklist(actorId: string, id: string) {
    return this.tenantDb.runPlatform(
      { actorId, reason: `Platform: Remove blocklist entry ${id}` },
      async (tx) => {
        const entry = await tx.tenantApplicationBlocklist.findUnique({ where: { id } });
        if (!entry) {
          throw new NotFoundException(`Blocklist entry '${id}' not found`);
        }

        await tx.tenantApplicationBlocklist.delete({ where: { id } });

        await this.auditService.record(tx, {
          tenantId: PLATFORM_TENANT_ID,
          userId: actorId,
          action: APPLICATION_AUDIT_ACTIONS.BLOCKLIST_REMOVED,
          entityType: 'TenantApplicationBlocklist',
          entityId: id,
          oldValues: { type: entry.type },
        });

        return { success: true };
      },
    );
  }
}
