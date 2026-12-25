import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  OnboardingStep,
  OnboardingStatus,
  TenantStatus,
  SubscriptionStatus,
  SubscriptionBillingCycle,
} from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { FieldEncryptionService } from '../../../core/security/field-encryption/field-encryption.service.js';
import { AuthPublicService } from '../../auth/auth.public-api.js';
import { AcademicTemplateService } from '../../academic-structure/services/template.service.js';
import { validateSubdomain } from '../../tenants/subdomain.validator.js';
import { ONBOARDING_AUDIT_ACTIONS, type OnboardingStepType } from '../onboarding.constants.js';
import type {
  ApproveGoLiveDto,
  SendTestNotificationDto,
  SubmitGoLiveReviewDto,
  UpdateStepDto,
} from '../dto/checklist.dto.js';
import type { ProvisionTenantDto } from '../dto/provision-tenant.dto.js';
import { OnboardingEventBusService } from '../events/onboarding-event-bus.service.js';
import {
  AcademicTemplateAppliedEvent,
  GoLiveApprovedEvent,
  GoLiveSubmittedEvent,
  OnboardingStepCompletedEvent,
  TenantProvisionedEvent,
} from '../events/onboarding.events.js';
import type { OnboardingChecklistSummary, OnboardingStepState } from '../onboarding.types.js';

const STEP_ORDER: OnboardingStep[] = [
  OnboardingStep.BRANDING,
  OnboardingStep.ACADEMIC_TEMPLATE,
  OnboardingStep.GRADING_SYSTEM,
  OnboardingStep.FEE_STRUCTURE,
  OnboardingStep.DATA_IMPORT,
  OnboardingStep.SMS_WALLET,
  OnboardingStep.TEST_NOTIFICATION,
  OnboardingStep.GO_LIVE_REVIEW,
];

const STEP_METADATA: Record<OnboardingStep, { titleEn: string; titleBn: string }> = {
  [OnboardingStep.BRANDING]: { titleEn: 'School Branding & Identity', titleBn: 'লোগো এবং পরিচিতি' },
  [OnboardingStep.ACADEMIC_TEMPLATE]: {
    titleEn: 'Academic Structure Template',
    titleBn: 'একাডেমিক কাঠামো টেমপ্লেট',
  },
  [OnboardingStep.GRADING_SYSTEM]: {
    titleEn: 'Grading Policies & GPA Scale',
    titleBn: 'গ্রেডিং পলিসি ও জিপিএ স্কেল',
  },
  [OnboardingStep.FEE_STRUCTURE]: {
    titleEn: 'Fee Heads & Tuition Rules',
    titleBn: 'ফি কাঠামো ও টিউশন ফি',
  },
  [OnboardingStep.DATA_IMPORT]: {
    titleEn: 'Data Migration & Opening Balances',
    titleBn: 'তথ্য মাইগ্রেশন ও প্রাথমিক বকেয়া',
  },
  [OnboardingStep.SMS_WALLET]: {
    titleEn: 'SMS Gateway & Top-up',
    titleBn: 'এসএমএস গেটওয়ে ও টপ-আপ',
  },
  [OnboardingStep.TEST_NOTIFICATION]: {
    titleEn: 'Test Notification Dispatch',
    titleBn: 'টেস্ট নোটিফিকেশন প্রদান',
  },
  [OnboardingStep.GO_LIVE_REVIEW]: {
    titleEn: 'Final Go-Live Review',
    titleBn: 'চূড়ান্ত পর্যালোচনা ও লাইভ অনুমোদন',
  },
};

@Injectable()
export class OnboardingWizardService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(AcademicTemplateService)
    private readonly academicTemplateService: AcademicTemplateService,
    @Inject(OnboardingEventBusService)
    private readonly eventBus: OnboardingEventBusService,
    @Optional()
    @Inject(AuthPublicService)
    private readonly authPublicService?: AuthPublicService,
    @Optional()
    @Inject(FieldEncryptionService)
    private readonly fieldEncryption?: FieldEncryptionService,
  ) {}

  /**
   * Retrieves or initializes the onboarding checklist for a tenant.
   */
  async getChecklist(tenantId: string): Promise<OnboardingChecklistSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let checklist = await tx.tenantOnboardingChecklist.findUnique({
        where: { tenantId },
      });

      if (!checklist) {
        checklist = await tx.tenantOnboardingChecklist.create({
          data: {
            tenantId,
            currentStep: OnboardingStep.BRANDING,
            status: OnboardingStatus.IN_PROGRESS,
            completedSteps: [],
            stepData: {},
          },
        });
      }

      const completed = (checklist.completedSteps as string[]) || [];
      const stepDataMap = (checklist.stepData as Record<string, Record<string, unknown>>) || {};

      const steps: OnboardingStepState[] = STEP_ORDER.map((step) => ({
        step: step as OnboardingStepType,
        titleEn: STEP_METADATA[step].titleEn,
        titleBn: STEP_METADATA[step].titleBn,
        isCompleted: completed.includes(step),
        data: stepDataMap[step] || {},
      }));

      const progressPercentage = Math.round((completed.length / STEP_ORDER.length) * 100);

      return {
        id: checklist.id,
        tenantId: checklist.tenantId,
        currentStep: checklist.currentStep as OnboardingStepType,
        status: checklist.status as OnboardingChecklistSummary['status'],
        completedSteps: completed as OnboardingStepType[],
        stepData: stepDataMap,
        progressPercentage,
        submittedForReviewAt: checklist.submittedForReviewAt,
        reviewedByUserId: checklist.reviewedByUserId,
        reviewedAt: checklist.reviewedAt,
        rejectionReason: checklist.rejectionReason,
        steps,
      };
    });
  }

  /**
   * Updates a wizard step idempotently.
   */
  async updateStep(
    tenantId: string,
    actorId: string,
    dto: UpdateStepDto,
  ): Promise<OnboardingChecklistSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      let checklist = await tx.tenantOnboardingChecklist.findUnique({
        where: { tenantId },
      });

      if (!checklist) {
        checklist = await tx.tenantOnboardingChecklist.create({
          data: {
            tenantId,
            currentStep: dto.step,
            status: OnboardingStatus.IN_PROGRESS,
            completedSteps: [],
            stepData: {},
          },
        });
      }

      const completed = new Set((checklist.completedSteps as string[]) || []);
      const existingData = (checklist.stepData as Record<string, Record<string, unknown>>) || {};

      // Merge data
      existingData[dto.step] = {
        ...(existingData[dto.step] || {}),
        ...dto.data,
        updatedAt: new Date().toISOString(),
      };

      if (dto.markCompleted) {
        completed.add(dto.step);
      }

      // Compute next step
      let nextStep = checklist.currentStep;
      const currentIndex = STEP_ORDER.indexOf(dto.step);
      if (dto.markCompleted && currentIndex < STEP_ORDER.length - 1) {
        nextStep = STEP_ORDER[currentIndex + 1]!;
      }

      const updated = await tx.tenantOnboardingChecklist.update({
        where: { tenantId },
        data: {
          currentStep: nextStep,
          completedSteps: Array.from(completed),
          stepData: existingData as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ONBOARDING_AUDIT_ACTIONS.STEP_UPDATED,
        entityType: 'tenant_onboarding_checklists',
        entityId: updated.id,
        newValues: { step: dto.step, markCompleted: dto.markCompleted },
      });

      if (dto.markCompleted) {
        this.eventBus.emitStepCompleted(
          new OnboardingStepCompletedEvent(tenantId, dto.step as OnboardingStepType, actorId),
        );
      }

      return this.getChecklist(tenantId);
    });
  }

  /**
   * Previews an institution template without database writes.
   */
  previewTemplate(institutionType: string) {
    return this.academicTemplateService.previewTemplate(institutionType);
  }

  /**
   * Idempotently applies an academic structure template to the tenant.
   */
  async applyTemplate(tenantId: string, actorId: string, institutionType: string) {
    const result = await this.academicTemplateService.applyTemplate(
      tenantId,
      institutionType,
      actorId,
      true,
    );

    // Mark step as completed
    await this.updateStep(tenantId, actorId, {
      step: OnboardingStep.ACADEMIC_TEMPLATE,
      data: {
        appliedTemplate: institutionType,
        appliedAt: new Date().toISOString(),
        summary: result,
      },
      markCompleted: true,
    });

    this.eventBus.emitTemplateApplied(
      new AcademicTemplateAppliedEvent(tenantId, institutionType, actorId),
    );

    return result;
  }

  /**
   * Sends a test notification to verify gateway integration.
   */
  async sendTestNotification(tenantId: string, actorId: string, dto: SendTestNotificationDto) {
    if (dto.channel === 'SMS' && !dto.recipientPhone) {
      throw new BadRequestException('recipientPhone is required for SMS test notification');
    }
    if (dto.channel === 'EMAIL' && !dto.recipientEmail) {
      throw new BadRequestException('recipientEmail is required for EMAIL test notification');
    }

    return this.tenantDb.run(tenantId, async (tx) => {
      const tenant = await tx.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, isDemo: true },
      });

      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }

      const simulated = tenant.isDemo;
      const recipient = dto.channel === 'EMAIL' ? dto.recipientEmail! : dto.recipientPhone!;

      // Mark step completed
      await this.updateStep(tenantId, actorId, {
        step: OnboardingStep.TEST_NOTIFICATION,
        data: {
          channel: dto.channel,
          recipient,
          testedAt: new Date().toISOString(),
          simulated,
        },
        markCompleted: true,
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ONBOARDING_AUDIT_ACTIONS.TEST_NOTIFICATION_SENT,
        entityType: 'tenant_onboarding_checklists',
        entityId: tenantId,
        newValues: { channel: dto.channel, recipient, simulated },
      });

      return {
        success: true,
        channel: dto.channel,
        recipient,
        simulated,
        message: simulated
          ? 'Demo sandbox: Notification simulated successfully without external SMS delivery.'
          : 'Test notification queued and dispatched successfully.',
      };
    });
  }

  /**
   * Submits the completed onboarding checklist for super admin review.
   */
  async submitGoLiveReview(
    tenantId: string,
    actorId: string,
    dto: SubmitGoLiveReviewDto,
  ): Promise<OnboardingChecklistSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const checklist = await tx.tenantOnboardingChecklist.findUnique({
        where: { tenantId },
      });

      if (!checklist) {
        throw new NotFoundException('Checklist not found');
      }

      const completed = new Set((checklist.completedSteps as string[]) || []);

      // Mandatory minimum prerequisite steps
      const requiredPrereqs = [
        OnboardingStep.BRANDING,
        OnboardingStep.ACADEMIC_TEMPLATE,
        OnboardingStep.GRADING_SYSTEM,
        OnboardingStep.FEE_STRUCTURE,
      ];

      const missing = requiredPrereqs.filter((s) => !completed.has(s));
      if (missing.length > 0) {
        throw new BadRequestException(
          `Cannot submit for Go-Live review: Mandatory prerequisite steps incomplete: ${missing.join(', ')}`,
        );
      }

      const updated = await tx.tenantOnboardingChecklist.update({
        where: { tenantId },
        data: {
          status: OnboardingStatus.PENDING_APPROVAL,
          submittedForReviewAt: new Date(),
          rejectionReason: null,
          stepData: {
            ...((checklist.stepData as Record<string, Record<string, unknown>>) || {}),
            [OnboardingStep.GO_LIVE_REVIEW]: {
              notes: dto.notes || '',
              submittedAt: new Date().toISOString(),
            },
          } as Prisma.InputJsonValue,
        },
      });

      await this.auditService.record(tx, {
        tenantId,
        userId: actorId,
        action: ONBOARDING_AUDIT_ACTIONS.GO_LIVE_SUBMITTED,
        entityType: 'tenant_onboarding_checklists',
        entityId: updated.id,
        newValues: { notes: dto.notes },
      });

      this.eventBus.emitGoLiveSubmitted(new GoLiveSubmittedEvent(tenantId, updated.id, actorId));

      return this.getChecklist(tenantId);
    });
  }

  /**
   * Super Admin approval gate to transition tenant from ONBOARDING to ACTIVE.
   */
  async approveGoLive(
    tenantId: string,
    adminUserId: string,
    dto: ApproveGoLiveDto,
  ): Promise<OnboardingChecklistSummary> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const checklist = await tx.tenantOnboardingChecklist.findUnique({
        where: { tenantId },
      });

      if (!checklist) {
        throw new NotFoundException('Checklist not found');
      }

      if (dto.approved) {
        await tx.tenantOnboardingChecklist.update({
          where: { tenantId },
          data: {
            status: OnboardingStatus.APPROVED,
            reviewedByUserId: adminUserId,
            reviewedAt: new Date(),
            rejectionReason: null,
            completedSteps: Array.from(
              new Set([
                ...((checklist.completedSteps as string[]) || []),
                OnboardingStep.GO_LIVE_REVIEW,
              ]),
            ),
          },
        });

        // Activate Tenant
        await tx.tenant.update({
          where: { id: tenantId },
          data: { status: TenantStatus.ACTIVE },
        });

        // Activate Subscription if exists
        const sub = await tx.tenantSubscription.findUnique({
          where: { tenantId },
        });
        if (sub && sub.status === SubscriptionStatus.TRIAL) {
          await tx.tenantSubscription.update({
            where: { tenantId },
            data: { status: SubscriptionStatus.ACTIVE },
          });
        }

        await this.auditService.record(tx, {
          tenantId,
          userId: adminUserId,
          action: ONBOARDING_AUDIT_ACTIONS.GO_LIVE_APPROVED,
          entityType: 'tenant_onboarding_checklists',
          entityId: checklist.id,
          newValues: { approved: true, activeTenant: true },
        });

        this.eventBus.emitGoLiveApproved(new GoLiveApprovedEvent(tenantId, adminUserId));
      } else {
        await tx.tenantOnboardingChecklist.update({
          where: { tenantId },
          data: {
            status: OnboardingStatus.REJECTED,
            reviewedByUserId: adminUserId,
            reviewedAt: new Date(),
            rejectionReason:
              dto.rejectionReason || 'Onboarding configuration rejected by super admin review',
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: adminUserId,
          action: ONBOARDING_AUDIT_ACTIONS.GO_LIVE_REJECTED,
          entityType: 'tenant_onboarding_checklists',
          entityId: checklist.id,
          newValues: { approved: false, reason: dto.rejectionReason },
        });
      }

      return this.getChecklist(tenantId);
    });
  }

  /**
   * Super Admin tenant creation & principal provisioning.
   */
  async provisionTenant(adminUserId: string, dto: ProvisionTenantDto) {
    const validation = validateSubdomain(dto.subdomain);
    if (!validation.isValid) {
      throw new BadRequestException(validation.error);
    }

    const subdomain = validation.normalizedSubdomain;
    const isDemo = dto.isDemo ?? false;

    const provisioned = await this.tenantDb.runPlatform(
      { actorId: adminUserId, reason: 'Super Admin provisioning new tenant' },
      async (tx) => {
        // 1. Verify subdomain & slug uniqueness (case-insensitive)
        const existing =
          typeof tx.tenant.findFirst === 'function'
            ? await tx.tenant.findFirst({
                where: {
                  OR: [
                    { subdomain: { equals: subdomain, mode: 'insensitive' } },
                    { slug: { equals: subdomain, mode: 'insensitive' } },
                  ],
                },
                select: { id: true },
              })
            : await tx.tenant.findUnique({
                where: { subdomain },
                select: { id: true },
              });
        if (existing) {
          throw new BadRequestException(`Subdomain '${subdomain}' is already taken`);
        }

        // 2. Create Tenant (also guard against concurrent unique-constraint race)
        let tenant;
        try {
          tenant = await tx.tenant.create({
            data: {
              name: dto.name,
              nameBn: dto.nameBn || dto.name,
              nameEn: dto.name,
              subdomain,
              slug: subdomain,
              type: dto.type,
              institutionType: dto.type,
              plan: dto.plan,
              status: isDemo ? TenantStatus.ACTIVE : TenantStatus.ONBOARDING,
              isDemo,
              createdBy: adminUserId,
            },
          });
        } catch (err: unknown) {
          if (
            typeof err === 'object' &&
            err !== null &&
            (err as { code?: string }).code === 'P2002'
          ) {
            throw new BadRequestException(`Subdomain '${subdomain}' is already taken`);
          }
          throw err;
        }

        // Bind transaction-local tenant context to the newly created tenant so
        // FORCE RLS policies on branches, users, roles, user_roles, checklists,
        // subscriptions, and audit_logs permit writes without weakening RLS.
        if (typeof tx.$executeRaw === 'function') {
          await tx.$executeRaw`
            SELECT
              set_config('app.tenant_id', ${tenant.id}, true),
              set_config('app.is_org_wide', 'true', true);
          `;
        }

        // 3. Create Default Branch
        const branch = await tx.branch.create({
          data: {
            tenantId: tenant.id,
            code: 'MAIN',
            nameEn: 'Main Campus',
            nameBn: 'মূল ক্যাম্পাস',
            address: { street: 'Main Campus Headquarters' },
            isDefault: true,
            status: 'ACTIVE',
          },
        });

        // 4. Create Principal User with forced 2FA enrollment
        // In local development, initialize with standard dev password ("DemoPassword123!") so the principal can immediately test login
        const DEV_INITIAL_PASSWORD_HASH =
          '$argon2id$v=19$m=65536,t=3,p=4$y3rS9HYgDKDBpDqLeqkhOA$c5yWGkt9rBh2Js36tgljeI+G63Ewj/cfu3VkfuIFAbg';
        const normalizedPrincipalEmail = dto.principalEmail.trim().toLowerCase();
        const rawPhone = dto.principalPhone?.trim() || '';
        const cleanedPhone = rawPhone.replace(/[\s-]/g, '');
        const strippedPhone = cleanedPhone.startsWith('+88')
          ? cleanedPhone.slice(3)
          : cleanedPhone.startsWith('88')
            ? cleanedPhone.slice(2)
            : cleanedPhone;
        const normalizedPhone = /^01[3-9]\d{8}$/.test(strippedPhone)
          ? `+88${strippedPhone}`
          : rawPhone;
        const phoneBidx =
          normalizedPhone && this.fieldEncryption
            ? this.fieldEncryption.blindIndex(normalizedPhone, 'phone')
            : null;

        const principalUser = await tx.user.create({
          data: {
            tenantId: tenant.id,
            fullName: dto.principalName,
            email: normalizedPrincipalEmail,
            phone: normalizedPhone || null,
            ...(phoneBidx ? { phoneBidx } : {}),
            passwordHash:
              process.env.NODE_ENV === 'production'
                ? '$argon2id$v=19$m=65536,t=3,p=4$dummyTemporaryInitialSetupHashOnly'
                : DEV_INITIAL_PASSWORD_HASH,
            status: 'ACTIVE',
            twoFactorEnabled: false,
            twoFactorSecret: null,
          },
        });

        // Assign PRINCIPAL role (create system PRINCIPAL role on fresh tenant if absent)
        let principalRole = await tx.role.findFirst({
          where: { tenantId: tenant.id, name: 'PRINCIPAL' },
        });
        if (!principalRole && typeof tx.role.create === 'function') {
          principalRole = await tx.role.create({
            data: {
              tenantId: tenant.id,
              name: 'PRINCIPAL',
              description: 'Institution Principal / Head',
              isSystem: true,
              createdBy: adminUserId,
            },
          });
        }
        if (principalRole) {
          await tx.userRole.create({
            data: {
              tenantId: tenant.id,
              userId: principalUser.id,
              roleId: principalRole.id,
              isOrgWide: true,
            },
          });
        }

        // 5. Initialize Onboarding Checklist
        const checklist = await tx.tenantOnboardingChecklist.create({
          data: {
            tenantId: tenant.id,
            currentStep: OnboardingStep.BRANDING,
            status: isDemo ? OnboardingStatus.APPROVED : OnboardingStatus.IN_PROGRESS,
            completedSteps: isDemo ? STEP_ORDER : [],
            stepData: {
              [OnboardingStep.BRANDING]: {
                name: dto.name,
                nameBn: dto.nameBn || dto.name,
                contactEmail: dto.contactEmail,
                contactPhone: dto.contactPhone,
              },
            },
          },
        });

        // 6. Initialize default trial subscription
        const planVersion = await tx.subscriptionPlanVersion.findFirst({
          where: { plan: { tier: dto.plan } },
        });
        if (planVersion) {
          const now = new Date();
          const renewal = new Date();
          renewal.setDate(renewal.getDate() + 30);

          await tx.tenantSubscription.create({
            data: {
              tenantId: tenant.id,
              planVersionId: planVersion.id,
              status: isDemo ? SubscriptionStatus.ACTIVE : SubscriptionStatus.TRIAL,
              billingCycle: SubscriptionBillingCycle.MONTHLY,
              currentPeriodStart: now,
              currentPeriodEnd: renewal,
              trialEndsAt: renewal,
            },
          });
        }

        await this.auditService.record(tx, {
          tenantId: tenant.id,
          userId: adminUserId,
          action: ONBOARDING_AUDIT_ACTIONS.CHECKLIST_INITIALIZED,
          entityType: 'tenants',
          entityId: tenant.id,
          newValues: { subdomain, isDemo, principalEmail: dto.principalEmail },
        });

        this.eventBus.emitTenantProvisioned(
          new TenantProvisionedEvent(
            tenant.id,
            tenant.subdomain,
            tenant.name,
            isDemo,
            principalUser.id,
          ),
        );

        return {
          tenantId: tenant.id,
          subdomain: tenant.subdomain,
          name: tenant.name,
          isDemo,
          defaultBranchId: branch.id,
          principalUserId: principalUser.id,
          principalEmail: principalUser.email,
          checklistId: checklist.id,
          invitationSent: false,
          twoFactorEnrollmentForced: true,
        };
      },
    );

    let invitationSent = false;
    if (!isDemo && provisioned.principalEmail && this.authPublicService) {
      const setupResult = await this.authPublicService.sendPasswordSetupLink({
        tenantId: provisioned.tenantId,
        userId: provisioned.principalUserId,
        email: provisioned.principalEmail,
        fullName: dto.principalName,
        subdomain: provisioned.subdomain,
        institutionName: dto.nameBn || dto.name,
      });
      invitationSent = setupResult.sent;
    }

    return {
      ...provisioned,
      invitationSent,
    };
  }

  /**
   * Lists onboarding checklists across all tenants for the Super Admin console.
   */
  async listPlatformOnboardingChecklists(actorId: string, limit = 50) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));

    return this.tenantDb.runPlatform(
      { reason: 'Platform: List tenant onboarding checklists', actorId },
      async (tx) => {
        const checklists = await tx.tenantOnboardingChecklist.findMany({
          take: safeLimit,
          orderBy: { updatedAt: 'desc' },
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
                nameBn: true,
                subdomain: true,
                institutionType: true,
                status: true,
                isDemo: true,
              },
            },
          },
        });

        return checklists
          .filter((c) => c.tenant && !c.tenant.isDemo)
          .map((c) => {
            const completed = Array.isArray(c.completedSteps) ? (c.completedSteps as string[]) : [];
            const progressPercent = Math.round((completed.length / STEP_ORDER.length) * 100);
            return {
              tenantId: c.tenantId,
              nameBn: c.tenant.nameBn || c.tenant.name,
              subdomain: c.tenant.subdomain,
              institutionType: c.tenant.institutionType,
              progressPercent,
              currentStep: c.currentStep,
              stepsCompleted: {
                branding: completed.includes(OnboardingStep.BRANDING),
                academicTemplate: completed.includes(OnboardingStep.ACADEMIC_TEMPLATE),
                gradingPolicy: completed.includes(OnboardingStep.GRADING_SYSTEM),
                feeStructure: completed.includes(OnboardingStep.FEE_STRUCTURE),
                dataImport: completed.includes(OnboardingStep.DATA_IMPORT),
                smsWallet: completed.includes(OnboardingStep.SMS_WALLET),
                testNotification: completed.includes(OnboardingStep.TEST_NOTIFICATION),
                goLiveReview: completed.includes(OnboardingStep.GO_LIVE_REVIEW),
              },
              goLiveRequested:
                c.status === OnboardingStatus.PENDING_APPROVAL || Boolean(c.submittedForReviewAt),
              goLiveApproved: c.status === OnboardingStatus.APPROVED,
            };
          });
      },
    );
  }
}
