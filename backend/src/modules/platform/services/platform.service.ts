import { PLATFORM_TENANT_ID } from '@smart-campus/shared';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  InstitutionType,
  PlanRequestStatus,
  PlanTier,
  Prisma,
  TenantStatus,
} from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { validateSubdomain } from '../../tenants/subdomain.validator.js';
import { TokenService } from '../../auth/token.service.js';
import type {
  CreateTenantDto,
  ImpersonateDto,
  SetFeatureFlagsDto,
  UpdateTenantPlanAndTypeDto,
} from '../dto/platform.dto.js';
import { PLATFORM_AUDIT_ACTIONS, PLATFORM_TOKEN_LIFETIMES } from '../platform.constants.js';

@Injectable()
export class PlatformService {
  constructor(
    @Inject(TenantDbService) private readonly tenantDb: TenantDbService,
    @Inject(AuditService) private readonly auditService: AuditService,
    @Inject(TokenService) private readonly tokenService: TokenService,
  ) {}

  /**
   * Lists all tenants across the platform with pagination and optional filtering.
   * Cross-tenant read performed exclusively through TenantDb.runPlatform.
   */
  async listTenants(
    actorId: string,
    ipAddress: string,
    query: {
      page?: number | undefined;
      limit?: number | undefined;
      status?: string | undefined;
      institutionType?: string | undefined;
      search?: string | undefined;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    return this.tenantDb.runPlatform(
      { reason: 'Platform: List all tenants', actorId },
      async (tx) => {
        const where: Prisma.TenantWhereInput = {
          deletedAt: null,
          id: { not: PLATFORM_TENANT_ID },
          ...(query.status ? { status: query.status as TenantStatus } : {}),
          ...(query.institutionType
            ? { institutionType: query.institutionType as InstitutionType }
            : {}),
          ...(query.search
            ? {
                OR: [
                  { name: { contains: query.search, mode: 'insensitive' } },
                  { subdomain: { contains: query.search, mode: 'insensitive' } },
                  { slug: { contains: query.search, mode: 'insensitive' } },
                ],
              }
            : {}),
        };

        const [total, items] = await Promise.all([
          tx.tenant.count({ where }),
          tx.tenant.findMany({
            where,
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              name: true,
              nameBn: true,
              nameEn: true,
              subdomain: true,
              slug: true,
              institutionType: true,
              plan: true,
              status: true,
              createdAt: true,
              updatedAt: true,
              _count: {
                select: {
                  users: true,
                  roles: true,
                },
              },
            },
          }),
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
   * Retrieves single tenant details by ID.
   */
  async getTenantDetails(actorId: string, ipAddress: string, tenantId: string) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: View tenant details for '${tenantId}'`, actorId },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
          include: {
            featureFlags: true,
            _count: {
              select: {
                users: true,
                roles: true,
                auditLogs: true,
              },
            },
          },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant with ID '${tenantId}' not found`);
        }

        return tenant;
      },
    );
  }

  /**
   * Creates a new tenant from the platform super admin console.
   */
  async createTenant(actorId: string, ipAddress: string, dto: CreateTenantDto) {
    const validation = validateSubdomain(dto.subdomain);
    if (!validation.isValid) {
      throw new BadRequestException(validation.error);
    }

    const subdomain = validation.normalizedSubdomain;

    return this.tenantDb.runPlatform(
      { reason: `Platform: Create tenant '${subdomain}'`, actorId },
      async (tx) => {
        const existing = await tx.tenant.findFirst({
          where: {
            OR: [
              { subdomain: { equals: subdomain, mode: 'insensitive' } },
              { slug: { equals: subdomain, mode: 'insensitive' } },
            ],
          },
          select: { id: true },
        });

        if (existing) {
          throw new BadRequestException(
            `Subdomain '${subdomain}' is already taken by another institution`,
          );
        }

        let tenant;
        try {
          tenant = await tx.tenant.create({
            data: {
              name: dto.name,
              nameBn: dto.nameBn ?? dto.name,
              nameEn: dto.nameEn ?? dto.name,
              subdomain,
              slug: subdomain,
              institutionType: dto.institutionType as InstitutionType,
              type: dto.institutionType as InstitutionType,
              plan: dto.plan as PlanTier,
              status: 'ACTIVE',
              createdBy: actorId,
            },
          });
        } catch (err: unknown) {
          if (
            typeof err === 'object' &&
            err !== null &&
            (err as { code?: string }).code === 'P2002'
          ) {
            throw new BadRequestException(
              `Subdomain '${subdomain}' is already taken by another institution`,
            );
          }
          throw err;
        }

        // Bind transaction-local tenant context to the newly created tenant so
        // FORCE RLS policies on roles and audit_logs permit writes without weakening RLS.
        if (typeof tx.$executeRaw === 'function') {
          await tx.$executeRaw`
            SELECT
              set_config('app.tenant_id', ${tenant.id}, true),
              set_config('app.is_org_wide', 'true', true);
          `;
        }

        // Initialize default administrator role
        await tx.role.create({
          data: {
            tenantId: tenant.id,
            name: 'ADMIN',
            description: 'Institutional Super Administrator',
            isSystem: true,
            createdBy: actorId,
          },
        });

        // Record initial tenant audit record
        await this.auditService.record(tx, {
          tenantId: tenant.id,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.TENANT_CREATED,
          entityType: 'Tenant',
          entityId: tenant.id,
          newValues: {
            name: tenant.name,
            subdomain: tenant.subdomain,
            institutionType: tenant.institutionType,
            plan: tenant.plan,
          },
          ipAddress,
        });

        return tenant;
      },
    );
  }

  /**
   * Suspends a tenant institution (e.g. non-payment, compliance review).
   */
  async suspendTenant(actorId: string, ipAddress: string, tenantId: string, reason: string) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Suspend tenant '${tenantId}': ${reason}`, actorId },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant with ID '${tenantId}' not found`);
        }

        if (tenant.status === 'SUSPENDED') {
          throw new BadRequestException('Tenant is already suspended');
        }

        const updated = await tx.tenant.update({
          where: { id: tenantId },
          data: {
            status: 'SUSPENDED',
            updatedBy: actorId,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.TENANT_SUSPENDED,
          entityType: 'Tenant',
          entityId: tenantId,
          oldValues: { status: tenant.status },
          newValues: { status: 'SUSPENDED', reason },
          ipAddress,
        });

        return updated;
      },
    );
  }

  /**
   * Reactivates a suspended tenant institution.
   */
  async reactivateTenant(actorId: string, ipAddress: string, tenantId: string, reason: string) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Reactivate tenant '${tenantId}': ${reason}`, actorId },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant with ID '${tenantId}' not found`);
        }

        if (tenant.status === 'ACTIVE') {
          throw new BadRequestException('Tenant is already active');
        }

        const updated = await tx.tenant.update({
          where: { id: tenantId },
          data: {
            status: 'ACTIVE',
            updatedBy: actorId,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.TENANT_REACTIVATED,
          entityType: 'Tenant',
          entityId: tenantId,
          oldValues: { status: tenant.status },
          newValues: { status: 'ACTIVE', reason },
          ipAddress,
        });

        return updated;
      },
    );
  }

  /**
   * Updates plan tier and institution type for a tenant.
   */
  async updatePlanAndType(
    actorId: string,
    ipAddress: string,
    tenantId: string,
    dto: UpdateTenantPlanAndTypeDto,
    reason?: string,
  ) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Update plan/type for tenant '${tenantId}'`, actorId },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant with ID '${tenantId}' not found`);
        }

        const updated = await tx.tenant.update({
          where: { id: tenantId },
          data: {
            plan: dto.plan as PlanTier,
            institutionType: dto.institutionType as InstitutionType,
            type: dto.institutionType as InstitutionType,
            updatedBy: actorId,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.TENANT_PLAN_UPDATED,
          entityType: 'Tenant',
          entityId: tenantId,
          oldValues: { plan: tenant.plan, institutionType: tenant.institutionType },
          newValues: { plan: dto.plan, institutionType: dto.institutionType, reason },
          ipAddress,
        });

        return updated;
      },
    );
  }

  /**
   * Retrieves feature flags configured for a specific tenant.
   */
  async getTenantFeatureFlags(actorId: string, ipAddress: string, tenantId: string) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Get feature flags for tenant '${tenantId}'`, actorId },
      async (tx) => {
        return tx.featureFlag.findMany({
          where: { tenantId },
          orderBy: { featureKey: 'asc' },
        });
      },
    );
  }

  /**
   * Sets or overrides feature flags and quotas for a tenant.
   */
  async updateTenantFeatureFlags(
    actorId: string,
    ipAddress: string,
    tenantId: string,
    dto: SetFeatureFlagsDto,
  ) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Update feature flags for tenant '${tenantId}'`, actorId },
      async (tx) => {
        const tenant = await tx.tenant.findUnique({
          where: { id: tenantId },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant with ID '${tenantId}' not found`);
        }

        const results = [];
        for (const flag of dto.flags) {
          const upserted = await tx.featureFlag.upsert({
            where: {
              tenantId_featureKey: {
                tenantId,
                featureKey: flag.featureKey,
              },
            },
            create: {
              tenantId,
              featureKey: flag.featureKey,
              isEnabled: flag.isEnabled,
              quotaLimits: (flag.quotaLimits as Prisma.InputJsonValue) ?? {},
            },
            update: {
              isEnabled: flag.isEnabled,
              quotaLimits: (flag.quotaLimits as Prisma.InputJsonValue) ?? {},
            },
          });
          results.push(upserted);
        }

        await this.auditService.record(tx, {
          tenantId,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.FEATURE_FLAGS_UPDATED,
          entityType: 'FeatureFlag',
          entityId: tenantId,
          newValues: { flags: dto.flags },
          ipAddress,
        });

        return results;
      },
    );
  }

  /**
   * Aggregates platform-wide statistics for the super admin dashboard.
   */
  async getPlatformStats(actorId: string, _ipAddress: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Platform: View platform-wide statistics', actorId },
      async (tx) => {
        const [
          totalTenants,
          activeTenants,
          suspendedTenants,
          pendingTenants,
          totalUsers,
          activeImpersonations,
        ] = await Promise.all([
          tx.tenant.count({ where: { deletedAt: null, id: { not: PLATFORM_TENANT_ID } } }),
          tx.tenant.count({
            where: { status: 'ACTIVE', deletedAt: null, id: { not: PLATFORM_TENANT_ID } },
          }),
          tx.tenant.count({
            where: { status: 'SUSPENDED', deletedAt: null, id: { not: PLATFORM_TENANT_ID } },
          }),
          tx.tenant.count({
            where: { status: 'PENDING', deletedAt: null, id: { not: PLATFORM_TENANT_ID } },
          }),
          tx.user.count({ where: { deletedAt: null } }),
          tx.impersonationSession.count({
            where: { isRevoked: false, expiresAt: { gt: new Date() } },
          }),
        ]);

        const [
          institutionsByType,
          tenantsByPlan,
          paidInvoicesAgg,
          dueInvoicesAgg,
          totalApplications,
          pendingApplications,
        ] = await Promise.all([
          tx.tenant.groupBy({
            by: ['institutionType'],
            _count: { id: true },
            where: { deletedAt: null, id: { not: PLATFORM_TENANT_ID } },
          }),
          tx.tenant.groupBy({
            by: ['plan'],
            _count: { id: true },
            where: { deletedAt: null, id: { not: PLATFORM_TENANT_ID } },
          }),
          tx.platformInvoice?.aggregate
            ? tx.platformInvoice.aggregate({
                _sum: { paidAmountPoisha: true },
              })
            : Promise.resolve({ _sum: { paidAmountPoisha: 0 } }),
          tx.platformInvoice?.aggregate
            ? tx.platformInvoice.aggregate({
                _sum: { dueAmountPoisha: true },
                where: { status: { in: ['ISSUED', 'PAST_DUE'] } },
              })
            : Promise.resolve({ _sum: { dueAmountPoisha: 0 } }),
          tx.tenantApplication?.count ? tx.tenantApplication.count() : Promise.resolve(0),
          tx.tenantApplication?.count
            ? tx.tenantApplication.count({ where: { status: 'PENDING' } })
            : Promise.resolve(0),
        ]);

        return {
          tenants: {
            total: totalTenants,
            active: activeTenants,
            suspended: suspendedTenants,
            pending: pendingTenants,
            byInstitutionType: institutionsByType.reduce(
              (acc, cur) => ({ ...acc, [cur.institutionType]: cur._count.id }),
              {},
            ),
            byPlan: tenantsByPlan.reduce((acc, cur) => ({ ...acc, [cur.plan]: cur._count.id }), {}),
          },
          users: {
            total: totalUsers,
          },
          revenue: {
            paidPoisha: paidInvoicesAgg._sum?.paidAmountPoisha ?? 0,
            duePoisha: dueInvoicesAgg._sum?.dueAmountPoisha ?? 0,
          },
          applications: {
            total: totalApplications,
            pending: pendingApplications,
          },
          security: {
            activeImpersonationSessions: activeImpersonations,
          },
        };
      },
    );
  }

  /**
   * Aggregates per-tenant resource usage metrics (students, teachers, SMS, payment volume, storage)
   * for the Super Admin usage dashboard.
   */
  async getPlatformUsage(
    actorId: string,
    query: {
      period?: string | undefined;
      page?: number | undefined;
      limit?: number | undefined;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 50));
    const skip = (page - 1) * limit;

    const now = new Date();
    let sinceDate: Date | undefined;
    if (query.period === 'CURRENT_MONTH') {
      sinceDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    } else if (query.period === 'LAST_MONTH') {
      sinceDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
    }

    return this.tenantDb.runPlatform(
      { reason: 'Platform: View per-tenant usage metrics', actorId },
      async (tx) => {
        const where: Prisma.TenantWhereInput = {
          deletedAt: null,
          id: { not: PLATFORM_TENANT_ID },
        };

        const [total, tenants] = await Promise.all([
          tx.tenant.count({ where }),
          tx.tenant.findMany({
            where,
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              name: true,
              nameBn: true,
              subdomain: true,
              plan: true,
              _count: {
                select: {
                  students: true,
                  teachers: true,
                  notificationLogs: sinceDate ? { where: { createdAt: { gte: sinceDate } } } : true,
                },
              },
              platformInvoices: {
                where: sinceDate ? { issueDate: { gte: sinceDate } } : undefined,
                select: { paidAmountPoisha: true },
              },
            },
          }),
        ]);

        const PLAN_QUOTAS: Record<string, { smsQuota: number; storageLimitMb: number }> = {
          BASIC: { smsQuota: 5000, storageLimitMb: 25000 },
          STANDARD: { smsQuota: 10000, storageLimitMb: 50000 },
          PREMIUM: { smsQuota: 20000, storageLimitMb: 100000 },
        };

        const items = tenants.map((t) => {
          const quotas = PLAN_QUOTAS[t.plan] ?? PLAN_QUOTAS.STANDARD!;
          const paymentVolumePoisha = t.platformInvoices.reduce(
            (sum, inv) => sum + (inv.paidAmountPoisha ?? 0),
            0,
          );
          return {
            id: t.id,
            nameBn: t.nameBn || t.name,
            subdomain: t.subdomain,
            studentsCount: t._count.students,
            teachersCount: t._count.teachers,
            smsSent: t._count.notificationLogs,
            smsQuota: quotas.smsQuota,
            paymentVolumePoisha: String(paymentVolumePoisha),
            storageMb: 0,
            storageLimitMb: quotas.storageLimitMb,
          };
        });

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
   * Starts an impersonation session:
   * - Requires a written reason (min 10 chars).
   * - Strictly time-limited (max 30 minutes).
   * - Flagged in the token and in every audit record created during it.
   * - Revocable.
   * - Read-only by default.
   * - Cannot touch passwords, 2FA, or auth settings.
   * - Recorded in tenant's audit log chain so target user can see it.
   */
  async impersonateUser(actorId: string, ipAddress: string, dto: ImpersonateDto) {
    const durationMinutes = Math.min(
      Math.max(1, dto.durationMinutes || 15),
      PLATFORM_TOKEN_LIFETIMES.MAX_IMPERSONATION_MINUTES,
    );
    const durationSeconds = durationMinutes * 60;
    const expiresAt = new Date(Date.now() + durationSeconds * 1000);
    const isReadOnly = dto.isReadOnly ?? true;

    return this.tenantDb.runPlatform(
      {
        reason: `Platform: Impersonate user '${dto.userId}' in tenant '${dto.tenantId}' (Reason: ${dto.reason})`,
        actorId,
      },
      async (tx) => {
        // 1. Verify tenant exists and is active
        const tenant = await tx.tenant.findUnique({
          where: { id: dto.tenantId },
        });

        if (!tenant) {
          throw new NotFoundException(`Tenant '${dto.tenantId}' not found`);
        }

        if (tenant.status !== 'ACTIVE' && tenant.status !== 'ONBOARDING') {
          throw new ForbiddenException(
            `Cannot impersonate users in tenant with status '${tenant.status}'`,
          );
        }

        // 2. Verify target user exists and is active
        const targetUser = await tx.user.findFirst({
          where: {
            tenantId: dto.tenantId,
            id: dto.userId,
            deletedAt: null,
          },
          include: {
            userRoles: {
              include: { role: true },
            },
          },
        });

        if (!targetUser) {
          throw new NotFoundException(`Target user '${dto.userId}' not found in specified tenant`);
        }

        const userRole = targetUser.userRoles[0]?.role?.name ?? 'USER';

        // 3. Create platform impersonation session record
        const session = await tx.impersonationSession.create({
          data: {
            superAdminId: actorId,
            tenantId: dto.tenantId,
            targetUserId: dto.userId,
            reason: dto.reason,
            isReadOnly,
            expiresAt,
          },
        });

        // 4. Generate impersonation JWT token
        const token = this.tokenService.generateAccessToken(
          {
            userId: targetUser.id,
            tenantId: tenant.id,
            userType: userRole,
            sessionId: `impersonation-${session.id}`,
            mfaVerified: true,
            isImpersonating: true,
            impersonatedBy: actorId,
            impersonationReason: dto.reason,
            impersonationSessionId: session.id,
            isReadOnly,
          },
          durationSeconds,
        );

        // 5. Record in the tenant's immutable audit chain so the user can inspect access history
        await this.auditService.record(tx, {
          tenantId: tenant.id,
          userId: targetUser.id,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.IMPERSONATION_STARTED,
          entityType: 'User',
          entityId: targetUser.id,
          newValues: {
            impersonationSessionId: session.id,
            impersonatedBy: actorId,
            reason: dto.reason,
            durationMinutes,
            isReadOnly,
            expiresAt: expiresAt.toISOString(),
          },
          metadata: {
            isImpersonating: true,
            impersonatedBy: actorId,
            impersonationReason: dto.reason,
          },
          ipAddress,
        });

        return {
          success: true,
          impersonationSessionId: session.id,
          targetUser: {
            id: targetUser.id,
            email: targetUser.email,
            fullName: targetUser.fullName,
            role: userRole,
          },
          token,
          expiresAt,
          durationMinutes,
          isReadOnly,
        };
      },
    );
  }

  /**
   * Revokes an active impersonation session immediately.
   */
  async revokeImpersonation(actorId: string, ipAddress: string, impersonationSessionId: string) {
    return this.tenantDb.runPlatform(
      {
        reason: `Platform: Revoke impersonation session '${impersonationSessionId}'`,
        actorId,
      },
      async (tx) => {
        const session = await tx.impersonationSession.findUnique({
          where: { id: impersonationSessionId },
        });

        if (!session) {
          throw new NotFoundException(
            `Impersonation session '${impersonationSessionId}' not found`,
          );
        }

        if (session.isRevoked) {
          throw new BadRequestException('Impersonation session is already revoked');
        }

        const updated = await tx.impersonationSession.update({
          where: { id: impersonationSessionId },
          data: {
            isRevoked: true,
            revokedAt: new Date(),
            revokedBy: actorId,
          },
        });

        await this.auditService.record(tx, {
          tenantId: session.tenantId,
          userId: session.targetUserId,
          actorRole: 'SUPER_ADMIN',
          action: PLATFORM_AUDIT_ACTIONS.IMPERSONATION_REVOKED,
          entityType: 'ImpersonationSession',
          entityId: impersonationSessionId,
          newValues: {
            isRevoked: true,
            revokedBy: actorId,
          },
          ipAddress,
        });

        return {
          success: true,
          message: 'Impersonation session revoked successfully',
          session: updated,
        };
      },
    );
  }

  /**
   * Lists all active impersonation sessions.
   */
  async listActiveImpersonations(actorId: string, _ipAddress: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Platform: List active impersonations', actorId },
      async (tx) => {
        return tx.impersonationSession.findMany({
          where: {
            isRevoked: false,
            expiresAt: { gt: new Date() },
          },
          orderBy: { createdAt: 'desc' },
        });
      },
    );
  }

  /**
   * Cross-tenant platform audit viewer.
   * Lists immutable audit logs across tenants with pagination and filtering.
   */
  async listPlatformAuditLogs(
    actorId: string,
    ipAddress: string,
    query: {
      page?: number | undefined;
      limit?: number | undefined;
      action?: string | undefined;
      tenantId?: string | undefined;
      entityType?: string | undefined;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    return this.tenantDb.runPlatform(
      { reason: 'Platform: List audit logs', actorId },
      async (tx) => {
        const where: Prisma.AuditLogWhereInput = {
          ...(query.action ? { action: query.action } : {}),
          ...(query.tenantId ? { tenantId: query.tenantId } : {}),
          ...(query.entityType ? { entityType: query.entityType } : {}),
        };

        const [total, items] = await Promise.all([
          tx.auditLog.count({ where }),
          tx.auditLog.findMany({
            where,
            skip,
            take: limit,
            orderBy: { createdAt: 'desc' },
            include: {
              tenant: {
                select: {
                  id: true,
                  name: true,
                  subdomain: true,
                },
              },
            },
          }),
        ]);

        return {
          items: items.map((log) => ({
            ...log,
            sequenceNumber: log.sequenceNumber.toString(),
          })),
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
   * Retrieves impersonation audit history for a specific user within their tenant.
   * Enables the impersonated user to see all platform accesses on their account.
   */
  async getUserImpersonationHistory(tenantId: string, userId: string) {
    return this.tenantDb.runPlatform(
      {
        reason: `User access history lookup for '${userId}' in tenant '${tenantId}'`,
        actorId: userId,
      },
      async (tx) => {
        return tx.impersonationSession.findMany({
          where: {
            tenantId,
            targetUserId: userId,
          },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            reason: true,
            isReadOnly: true,
            isRevoked: true,
            createdAt: true,
            expiresAt: true,
            revokedAt: true,
          },
        });
      },
    );
  }

  // ============================================================================
  // PLAN UPGRADE / ACCESS REQUESTS MANAGEMENT (SUPER ADMIN)
  // ============================================================================

  async listPlanUpgradeRequests(actorId: string, status?: string) {
    return this.tenantDb.runPlatform(
      { reason: 'Platform: List plan upgrade requests', actorId },
      async (tx) => {
        return tx.planUpgradeRequest.findMany({
          where: status ? { status: status as PlanRequestStatus } : undefined,
          orderBy: { createdAt: 'desc' },
          include: {
            tenant: {
              select: {
                id: true,
                name: true,
                nameBn: true,
                subdomain: true,
                institutionType: true,
                plan: true,
              },
            },
          },
        });
      },
    );
  }

  async approvePlanUpgradeRequest(
    actorId: string,
    ipAddress: string,
    requestId: string,
    reviewNote?: string | null,
  ) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Approve plan upgrade request '${requestId}'`, actorId },
      async (tx) => {
        const req = await tx.planUpgradeRequest.findUnique({
          where: { id: requestId },
          include: { tenant: true },
        });

        if (!req) {
          throw new NotFoundException(`Plan upgrade request '${requestId}' not found`);
        }

        if (req.status !== 'PENDING') {
          throw new BadRequestException(`Request is already ${req.status.toLowerCase()}`);
        }

        // 1. Update the tenant's plan & institutionType so the principal has immediate access
        await tx.tenant.update({
          where: { id: req.tenantId },
          data: {
            institutionType: req.requestedType,
            type: req.requestedType,
            plan: req.requestedPlan as PlanTier,
            updatedBy: actorId,
          },
        });

        // 2. Mark request as APPROVED
        const updatedReq = await tx.planUpgradeRequest.update({
          where: { id: requestId },
          data: {
            status: 'APPROVED',
            reviewedBy: actorId,
            reviewedAt: new Date(),
            reviewNote: reviewNote || 'Approved by Super Admin',
          },
        });

        // 3. Write immutable audit log
        await this.auditService.record(tx, {
          tenantId: req.tenantId,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: 'PLAN_UPGRADE_REQUEST_APPROVED',
          entityType: 'PlanUpgradeRequest',
          entityId: requestId,
          oldValues: {
            plan: req.currentPlan,
            institutionType: req.currentType,
          },
          newValues: {
            plan: req.requestedPlan,
            institutionType: req.requestedType,
            status: 'APPROVED',
            reviewNote,
          },
          ipAddress,
        });

        return updatedReq;
      },
    );
  }

  async rejectPlanUpgradeRequest(
    actorId: string,
    ipAddress: string,
    requestId: string,
    reviewNote?: string | null,
  ) {
    return this.tenantDb.runPlatform(
      { reason: `Platform: Reject plan upgrade request '${requestId}'`, actorId },
      async (tx) => {
        const req = await tx.planUpgradeRequest.findUnique({
          where: { id: requestId },
        });

        if (!req) {
          throw new NotFoundException(`Plan upgrade request '${requestId}' not found`);
        }

        if (req.status !== 'PENDING') {
          throw new BadRequestException(`Request is already ${req.status.toLowerCase()}`);
        }

        const updatedReq = await tx.planUpgradeRequest.update({
          where: { id: requestId },
          data: {
            status: 'REJECTED',
            reviewedBy: actorId,
            reviewedAt: new Date(),
            reviewNote: reviewNote || 'Rejected by Super Admin',
          },
        });

        await this.auditService.record(tx, {
          tenantId: req.tenantId,
          userId: actorId,
          actorRole: 'SUPER_ADMIN',
          action: 'PLAN_UPGRADE_REQUEST_REJECTED',
          entityType: 'PlanUpgradeRequest',
          entityId: requestId,
          newValues: {
            status: 'REJECTED',
            reviewNote,
          },
          ipAddress,
        });

        return updatedReq;
      },
    );
  }
}
