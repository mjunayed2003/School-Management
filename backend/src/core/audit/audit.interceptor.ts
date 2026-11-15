import {
  type CallHandler,
  type ExecutionContext,
  Inject,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { type Observable, tap } from 'rxjs';
import { TenantDbService } from '../database/tenant-db.service.js';
import { appLogger } from '../logging/pino.logger.js';
import { AUDITED_METADATA_KEY } from './audit.decorator.js';
import { AuditService } from './audit.service.js';
import type { AuditedMetadata } from './audit.types.js';

interface RequestWithPrincipal extends Request {
  user?: {
    tenantId?: string;
    sub?: string;
    id?: string;
    role?: string;
    roles?: string[];
  };
}

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(AuditService)
    private readonly auditService: AuditService,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.getAllAndOverride<AuditedMetadata | undefined>(
      AUDITED_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!metadata) {
      return next.handle();
    }

    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const tenantId = request.user?.tenantId;

    if (!tenantId) {
      // Unauthenticated or platform route; pass through
      return next.handle();
    }

    const userId = request.user?.sub ?? request.user?.id ?? null;
    const actorRole = request.user?.role ?? request.user?.roles?.[0] ?? null;
    const ipAddress = request.ip ?? null;
    const userAgent = request.get('user-agent') ?? null;
    const oldValues = request.method === 'PATCH' || request.method === 'PUT' ? null : null;
    const newValues =
      request.body && typeof request.body === 'object'
        ? (request.body as Record<string, unknown>)
        : null;

    return next.handle().pipe(
      tap({
        next: (result) => {
          let entityId = 'unknown';
          if (metadata.extractEntityId) {
            entityId = metadata.extractEntityId(request, result);
          } else if (result && typeof result === 'object' && 'id' in result) {
            entityId = String((result as { id: unknown }).id);
          } else if (
            request.params &&
            typeof request.params === 'object' &&
            'id' in request.params
          ) {
            entityId = String(request.params['id']);
          }

          // Asynchronously record the audit entry in a transaction
          this.tenantDb
            .runWithTenant(tenantId, async (tx) => {
              await this.auditService.record(tx, {
                tenantId,
                userId,
                actorRole,
                action: metadata.action,
                entityType: metadata.entityType,
                entityId,
                oldValues,
                newValues,
                ipAddress,
                userAgent,
              });
            })
            .catch((err) => {
              appLogger.error(
                {
                  err: err instanceof Error ? err.message : String(err),
                  action: metadata.action,
                  tenantId,
                },
                'AuditInterceptor failed to record audit entry',
              );
            });
        },
      }),
    );
  }
}
