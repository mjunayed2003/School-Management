import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { AuditService } from '../../../core/audit/audit.service.js';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import { appLogger } from '../../../core/logging/pino.logger.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import type { NotificationsPublicService } from '../../notifications/notifications.public-api.js';
import type { CreateScheduledReportDto } from '../dto/schedule-report.dto.js';
import type { ReportFilterCriterion, ReportSortCriterion } from '../reporting.types.js';
import { AUDIT_ACTIONS, REPORT_LIMITS, REPORTING_PERMISSIONS } from '../reporting.constants.js';
import { DatasetRegistryService } from './dataset-registry.service.js';
import { ReportExportService } from './report-export.service.js';
import { SavedReportService } from './saved-report.service.js';

@Injectable()
export class ScheduledReportService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
    @Inject(SavedReportService)
    private readonly savedReportService: SavedReportService,
    @Inject(DatasetRegistryService)
    private readonly datasetRegistry: DatasetRegistryService,
    @Inject(ReportExportService)
    private readonly exportService: ReportExportService,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject('NotificationsPublicService')
    private readonly notificationsService: NotificationsPublicService,
  ) {}

  async createSchedule(
    tenantId: string,
    dto: CreateScheduledReportDto,
    principal: AuthenticatedPrincipal,
  ) {
    // Verify report definition exists
    const reportDef = await this.savedReportService.getSavedReportById(
      tenantId,
      dto.reportDefinitionId,
      principal,
    );

    // Branch scoping validation
    let branchId: string | null = null;
    if (!principal.isOrgWide) {
      const allowed = principal.allowedBranchIds ?? [];
      const requestedBranch = dto.branchId || reportDef.branchId || principal.activeBranchId;
      if (!requestedBranch || !allowed.includes(requestedBranch)) {
        throw new ForbiddenException(
          `Access denied: You do not have permissions to schedule reports for campus branch '${requestedBranch || 'null'}'`,
        );
      }
      branchId = requestedBranch;
    } else {
      branchId = dto.branchId || reportDef.branchId || null;
    }

    const frequency = dto.frequency || 'WEEKLY';
    const nextRunAt = this.calculateNextRun(frequency);

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: branchId || undefined,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const schedule = await tx.scheduledReport.create({
          data: {
            tenantId,
            branchId,
            reportDefinitionId: dto.reportDefinitionId,
            frequency: dto.frequency || 'WEEKLY',
            format: dto.format || 'CSV',
            recipientUserIds: (dto.recipientUserIds as Prisma.InputJsonValue) || [],
            recipientEmails: (dto.recipientEmails as Prisma.InputJsonValue) || [],
            status: 'ACTIVE',
            includeSensitive: dto.includeSensitive || reportDef.includeSensitive,
            nextRunAt,
            createdById: principal.userId,
          },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: AUDIT_ACTIONS.SCHEDULED_REPORT_CREATED,
          entityType: 'SCHEDULED_REPORT',
          entityId: schedule.id,
          newValues: { frequency: schedule.frequency, format: schedule.format },
        });

        return schedule;
      },
    );
  }

  async listSchedules(tenantId: string, principal: AuthenticatedPrincipal) {
    const isAdmin =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL';

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const where: Prisma.ScheduledReportWhereInput = {
          tenantId,
          ...(isAdmin ? {} : { createdById: principal.userId }),
        };

        if (!principal.isOrgWide && principal.activeBranchId) {
          where.branchId = principal.activeBranchId;
        }

        return tx.scheduledReport.findMany({
          where,
          take: 50,
          orderBy: { createdAt: 'desc' },
          include: {
            reportDefinition: {
              select: { id: true, name: true, datasetId: true },
            },
          },
        });
      },
    );
  }

  async deleteSchedule(tenantId: string, scheduleId: string, principal: AuthenticatedPrincipal) {
    const isAdmin =
      principal.role === 'SUPER_ADMIN' ||
      principal.role === 'ADMIN' ||
      principal.role === 'PRINCIPAL';

    return this.tenantDb.run(
      {
        tenantId,
        branchIds: principal.allowedBranchIds,
        activeBranchId: principal.activeBranchId,
        isOrgWide: principal.isOrgWide,
      },
      async (tx) => {
        const existing = await tx.scheduledReport.findFirst({
          where: { tenantId, id: scheduleId },
        });
        if (!existing) {
          throw new NotFoundException(`Scheduled report '${scheduleId}' not found`);
        }
        if (!isAdmin && existing.createdById !== principal.userId) {
          throw new ForbiddenException('Access denied: Cannot delete another user schedule');
        }

        await tx.scheduledReport.delete({
          where: { tenantId_id: { tenantId, id: scheduleId } },
        });

        await this.auditService.record(tx, {
          tenantId,
          userId: principal.userId,
          action: AUDIT_ACTIONS.SCHEDULED_REPORT_DELETED,
          entityType: 'SCHEDULED_REPORT',
          entityId: scheduleId,
          newValues: { deleted: true },
        });

        return { deleted: true, id: scheduleId };
      },
    );
  }

  /**
   * Executes scheduled report delivery.
   * NON-NEGOTIABLE SECURITY RULE: Real-time recipient permission re-checking at send time!
   * Any recipient who lost report.view or report.sensitive is silently excluded and audited.
   */
  async executeScheduledDelivery(
    tenantId: string,
    scheduleId: string,
    callerPrincipal: AuthenticatedPrincipal,
  ): Promise<{
    deliveredRecipientsCount: number;
    rejectedRecipientsCount: number;
    exportId: string;
  }> {
    const schedule = await this.tenantDb.run({ tenantId }, async (tx) => {
      return tx.scheduledReport.findFirst({
        where: { tenantId, id: scheduleId, status: 'ACTIVE' },
        include: { reportDefinition: true },
      });
    });

    if (!schedule) {
      throw new NotFoundException(`Active scheduled report '${scheduleId}' not found`);
    }

    const def = schedule.reportDefinition;
    const dataset = this.datasetRegistry.getDataset(def.datasetId);
    if (!dataset) {
      throw new BadRequestException(`Dataset '${def.datasetId}' not found`);
    }

    const selectedFields = def.selectedFields as string[];
    const validatedFields = this.datasetRegistry.validateAndFilterFields(
      dataset,
      selectedFields,
      true, // allow query execution
      schedule.includeSensitive,
    );

    // 1. RE-CHECK RECIPIENT PERMISSIONS IN REAL-TIME AT SEND TIME
    const recipientUserIds = (schedule.recipientUserIds as string[]) || [];
    const recipientEmails = (schedule.recipientEmails as string[]) || [];

    const authorizedEmails: string[] = [];
    let rejectedCount = 0;

    // Verify each user-id based recipient
    if (recipientUserIds.length > 0) {
      await this.tenantDb.run({ tenantId }, async (tx) => {
        const users = await tx.user.findMany({
          where: {
            tenantId,
            id: { in: recipientUserIds },
          },
          include: {
            userRoles: {
              include: {
                role: {
                  include: {
                    rolePermissions: {
                      include: { permission: true },
                    },
                  },
                },
              },
            },
          },
        });

        const foundUserIds = new Set(users.map((u) => u.id));
        for (const uid of recipientUserIds) {
          if (!foundUserIds.has(uid)) {
            rejectedCount++;
            await this.auditService.record(tx, {
              tenantId,
              userId: callerPrincipal.userId,
              action: AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED,
              entityType: 'SCHEDULED_REPORT',
              entityId: scheduleId,
              newValues: { rejectedUserId: uid, reason: 'USER_NOT_FOUND_OR_DELETED' },
            });
          }
        }

        for (const u of users) {
          if (u.status !== 'ACTIVE') {
            rejectedCount++;
            await this.auditService.record(tx, {
              tenantId,
              userId: callerPrincipal.userId,
              action: AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED,
              entityType: 'SCHEDULED_REPORT',
              entityId: scheduleId,
              newValues: { rejectedUserId: u.id, reason: 'USER_INACTIVE_OR_SUSPENDED' },
            });
            continue;
          }

          const userPermissions = u.userRoles.flatMap((ur) =>
            ur.role.rolePermissions.map((rp) => rp.permission.code),
          );

          const hasView =
            u.userRoles.some((ur) => ur.role.name === 'ADMIN') ||
            userPermissions.includes(REPORTING_PERMISSIONS.REPORT_VIEW);

          const hasSensitive =
            !schedule.includeSensitive ||
            u.userRoles.some((ur) => ur.role.name === 'ADMIN') ||
            userPermissions.includes(REPORTING_PERMISSIONS.REPORT_SENSITIVE);

          if (hasView && hasSensitive && u.email) {
            authorizedEmails.push(u.email);
          } else {
            rejectedCount++;
            appLogger.warn(
              { userId: u.id, tenantId, scheduleId },
              '[ScheduledReportService] Recipient rejected at send time due to insufficient permissions',
            );
            await this.auditService.record(tx, {
              tenantId,
              userId: callerPrincipal.userId,
              action: AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED,
              entityType: 'SCHEDULED_REPORT',
              entityId: scheduleId,
              newValues: { rejectedUserId: u.id, reason: 'INSUFFICIENT_PERMISSIONS' },
            });
          }
        }
      });
    }

    // Direct emails configured in schedule are checked against active staff/admin directory with strict permissions
    for (const email of recipientEmails) {
      if (!authorizedEmails.includes(email)) {
        await this.tenantDb.run({ tenantId }, async (tx) => {
          const user = await tx.user.findFirst({
            where: { tenantId, email, status: 'ACTIVE' },
            include: {
              userRoles: {
                include: {
                  role: {
                    include: {
                      rolePermissions: {
                        include: { permission: true },
                      },
                    },
                  },
                },
              },
            },
          });

          if (!user) {
            rejectedCount++;
            await this.auditService.record(tx, {
              tenantId,
              userId: callerPrincipal.userId,
              action: AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED,
              entityType: 'SCHEDULED_REPORT',
              entityId: scheduleId,
              newValues: {
                rejectedEmail: email,
                reason: 'UNAUTHORIZED_EXTERNAL_EMAIL_OR_INACTIVE',
              },
            });
            return;
          }

          const userPermissions = user.userRoles.flatMap((ur) =>
            ur.role.rolePermissions.map((rp) => rp.permission.code),
          );

          const hasView =
            user.userRoles.some((ur) => ur.role.name === 'ADMIN') ||
            userPermissions.includes(REPORTING_PERMISSIONS.REPORT_VIEW);

          const hasSensitive =
            !schedule.includeSensitive ||
            user.userRoles.some((ur) => ur.role.name === 'ADMIN') ||
            userPermissions.includes(REPORTING_PERMISSIONS.REPORT_SENSITIVE);

          if (hasView && hasSensitive) {
            authorizedEmails.push(email);
          } else {
            rejectedCount++;
            await this.auditService.record(tx, {
              tenantId,
              userId: callerPrincipal.userId,
              action: AUDIT_ACTIONS.SCHEDULED_REPORT_RECIPIENT_REJECTED,
              entityType: 'SCHEDULED_REPORT',
              entityId: scheduleId,
              newValues: { rejectedEmail: email, reason: 'INSUFFICIENT_PERMISSIONS' },
            });
          }
        });
      }
    }

    // 2. Query dataset & generate export
    const queryRes = await this.tenantDb.run(
      {
        tenantId,
        branchIds: callerPrincipal.allowedBranchIds,
        activeBranchId: schedule.branchId || undefined,
        isOrgWide: callerPrincipal.isOrgWide,
      },
      async (tx) => {
        return dataset.resolveQuery(tx, {
          tenantId,
          branchIds: callerPrincipal.allowedBranchIds,
          activeBranchId: schedule.branchId || undefined,
          isOrgWide: callerPrincipal.isOrgWide,
          selectedFields,
          filters: (def.filters as unknown as ReportFilterCriterion[]) ?? [],
          sorts: (def.sorts as unknown as ReportSortCriterion[]) ?? [],
          limit: REPORT_LIMITS.MAX_EXPORT_ROWS,
          offset: 0,
          principal: callerPrincipal,
        });
      },
    );

    const exportRes = await this.exportService.generateExport(
      tenantId,
      {
        datasetId: def.datasetId,
        reportDefinitionId: def.id,
        format: schedule.format,
        selectedFields,
        filters: [],
        sorts: [],
        branchId: schedule.branchId || undefined,
        includeSensitive: schedule.includeSensitive,
      },
      queryRes.rows,
      validatedFields,
      callerPrincipal,
    );

    // 3. Dispatch to authorized recipients via NotificationsPublicService
    for (const email of authorizedEmails) {
      try {
        await this.notificationsService.sendEmail(
          tenantId,
          {
            recipient: email,
            subject: `[Scheduled Report] ${def.name}`,
            body: `<p>Your scheduled report <strong>${def.name}</strong> has been generated.</p>
                   <p><a href="${exportRes.downloadUrl}">Click here to download your report</a> (Expires in 15 minutes).</p>`,
            isHtml: true,
          },
          callerPrincipal,
        );
      } catch (err: unknown) {
        appLogger.warn(
          { err: err instanceof Error ? err.message : String(err), email },
          '[ScheduledReportService] Failed to dispatch email to recipient',
        );
      }
    }

    // 4. Update schedule lastRunAt and nextRunAt
    const nextRun = this.calculateNextRun(schedule.frequency);
    await this.tenantDb.run({ tenantId }, async (tx) => {
      await tx.scheduledReport.update({
        where: { tenantId_id: { tenantId, id: scheduleId } },
        data: {
          lastRunAt: new Date(),
          nextRunAt: nextRun,
        },
      });
    });

    await this.auditService.log({
      tenantId,
      userId: callerPrincipal.userId,
      action: AUDIT_ACTIONS.SCHEDULED_REPORT_DISPATCHED,
      entityType: 'SCHEDULED_REPORT',
      entityId: scheduleId,
      details: {
        deliveredCount: authorizedEmails.length,
        rejectedCount,
        exportId: exportRes.exportId,
      },
    });

    return {
      deliveredRecipientsCount: authorizedEmails.length,
      rejectedRecipientsCount: rejectedCount,
      exportId: exportRes.exportId,
    };
  }

  private calculateNextRun(frequency: string): Date {
    const next = new Date();
    if (frequency === 'DAILY') {
      next.setDate(next.getDate() + 1);
    } else if (frequency === 'MONTHLY') {
      next.setMonth(next.getMonth() + 1);
    } else {
      // WEEKLY
      next.setDate(next.getDate() + 7);
    }
    return next;
  }
}
