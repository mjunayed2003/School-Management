import { Controller, ForbiddenException, Get, Inject, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import type { HashChainVerificationResult } from '../../../core/audit/audit.types.js';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { AuditQueryDto } from '../dto/audit-query.dto.js';
import { AuditQueryService, type PaginatedAuditResult } from '../services/audit-query.service.js';

interface AuthenticatedRequest extends Request {
  user?: {
    id?: string;
    sub?: string;
    tenantId: string;
    role?: string;
    roles?: string[];
  };
}

const AUTHORIZED_AUDIT_ROLES = [
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'HEADMASTER',
  'AUDITOR',
  'ACCOUNTANT',
];

@Controller({ path: 'audit-logs', version: '1' })
@UseGuards(JwtAuthGuard, TenantAuthGuard)
export class AuditController {
  constructor(
    @Inject(AuditQueryService)
    private readonly auditQueryService: AuditQueryService,
  ) {}

  private checkAuditAuthorization(req: AuthenticatedRequest): {
    tenantId: string;
    actorId: string;
    actorRole: string;
  } {
    const tenantId = req.user?.tenantId;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context is required');
    }

    const actorRole = req.user?.role ?? req.user?.roles?.[0] ?? 'UNKNOWN';
    if (!AUTHORIZED_AUDIT_ROLES.includes(actorRole)) {
      throw new ForbiddenException(
        `Role '${actorRole}' is not authorized to inspect security audit logs`,
      );
    }

    const actorId = req.user?.sub ?? req.user?.id ?? '00000000-0000-0000-0000-000000000000';
    return { tenantId, actorId, actorRole };
  }

  @Get()
  async getAuditLogs(
    @Query() query: AuditQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<PaginatedAuditResult> {
    const { tenantId } = this.checkAuditAuthorization(req);
    return this.auditQueryService.queryAuditLogs(tenantId, query);
  }

  @Get('export')
  async exportAuditLogs(
    @Query() query: AuditQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ records: unknown[]; count: number }> {
    const { tenantId, actorId, actorRole } = this.checkAuditAuthorization(req);
    const ipAddress = req.ip;
    const userAgent = req.get('user-agent');

    return this.auditQueryService.exportAuditLogs(
      tenantId,
      { actorId, actorRole, ipAddress, userAgent },
      query,
    );
  }

  @Get('verify-chain')
  async verifyChain(@Req() req: AuthenticatedRequest): Promise<HashChainVerificationResult> {
    const { tenantId } = this.checkAuditAuthorization(req);
    return this.auditQueryService.verifyChain(tenantId);
  }
}
