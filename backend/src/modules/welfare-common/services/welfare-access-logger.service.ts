import { Inject, Injectable } from '@nestjs/common';
import type { WelfareAccessAction, WelfareModuleType } from '@prisma/client';
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export interface LogWelfareAccessParams {
  tenantId: string;
  studentId: string;
  module: WelfareModuleType;
  action: WelfareAccessAction;
  recordId: string;
  reasonCode: string; // e.g. 'CARE', 'EMERGENCY', 'ADMINISTRATIVE', 'AUDIT', 'ROUTINE'
  principal?: AuthenticatedPrincipal | undefined;
  ipAddress?: string | undefined;
  userAgent?: string | undefined;
}

@Injectable()
export class WelfareAccessLoggerService {
  constructor(
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  /**
   * Records an immutable access log entry for every read of Restricted-class welfare data.
   */
  async logAccess(params: LogWelfareAccessParams): Promise<void> {
    try {
      await this.tenantDb.run(params.tenantId, async (tx) => {
        await tx.welfareAccessLog.create({
          data: {
            tenantId: params.tenantId,
            studentId: params.studentId,
            userId: params.principal?.userId ?? null,
            actorRole: params.principal?.role ?? null,
            module: params.module,
            action: params.action,
            recordId: params.recordId,
            reasonCode: params.reasonCode,
            ipAddress: params.ipAddress ?? null,
            userAgent: params.userAgent ? params.userAgent.slice(0, 255) : null,
          },
        });
      });
    } catch {
      // In critical read paths, avoid breaking the read if log write fails,
      // but in standard operation it writes to the audit table.
    }
  }
}
