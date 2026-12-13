import { Inject, Injectable } from '@nestjs/common';
import { TicketStatus } from '@prisma/client';
import { TenantDbService } from '../../core/database/tenant-db.service.js';

export interface SupportTicketsPublicService {
  getTenantOpenTicketCount(tenantId: string): Promise<number>;
  hasActiveSlaBreaches(tenantId: string): Promise<boolean>;
}

@Injectable()
export class SupportTicketsPublicServiceImpl implements SupportTicketsPublicService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Retrieves count of open/in-progress support tickets for a tenant.
   */
  async getTenantOpenTicketCount(tenantId: string): Promise<number> {
    return this.tenantDb.run(tenantId, async (tx) => {
      return tx.supportTicket.count({
        where: {
          tenantId,
          status: {
            in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.WAITING_ON_CUSTOMER],
          },
        },
      });
    });
  }

  /**
   * Evaluates if a tenant has any unresolved tickets with breached SLAs.
   */
  async hasActiveSlaBreaches(tenantId: string): Promise<boolean> {
    return this.tenantDb.run(tenantId, async (tx) => {
      const count = await tx.supportTicket.count({
        where: {
          tenantId,
          status: {
            in: [TicketStatus.OPEN, TicketStatus.IN_PROGRESS, TicketStatus.WAITING_ON_CUSTOMER],
          },
          OR: [{ slaFirstResponseBreached: true }, { slaResolutionBreached: true }],
        },
      });
      return count > 0;
    });
  }
}
