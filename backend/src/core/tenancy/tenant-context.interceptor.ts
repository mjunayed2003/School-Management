import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { type Observable, from } from 'rxjs';
import type { AuthenticatedPrincipal } from './tenant-context.interface.js';
import { runWithTenantContext } from './tenant-context.storage.js';

interface AuthenticatedRequest extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class TenantContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.user;

    if (!principal || !principal.tenantId) {
      return next.handle();
    }

    return from(
      runWithTenantContext(
        {
          tenantId: principal.tenantId,
          userId: principal.userId ?? principal.sub ?? principal.id,
          requestId: typeof request.id === 'string' ? request.id : undefined,
        },
        async () => {
          return new Promise((resolve, reject) => {
            next.handle().subscribe({
              next: (val) => resolve(val),
              error: (err: unknown) => reject(err),
            });
          });
        },
      ),
    );
  }
}
