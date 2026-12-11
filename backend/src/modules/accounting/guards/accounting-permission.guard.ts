import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export const ACCOUNTING_PERMISSION_KEY = 'accounting_permission';
export const RequireAccountingPermission = (permission: string) =>
  SetMetadata(ACCOUNTING_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class AccountingPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(ACCOUNTING_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Platform Super Admin / Tenant Admin has all permissions
    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      return true;
    }

    switch (requiredPermission) {
      case 'accounting.read':
        return ['PRINCIPAL', 'ACCOUNTANT', 'HEADMASTER'].includes(user.role);

      case 'accounting.post':
        return ['ACCOUNTANT', 'PRINCIPAL', 'HEADMASTER'].includes(user.role);

      case 'accounting.approve':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      case 'accounting.close':
      case 'accounting.reopen':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      case 'budget.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT'].includes(user.role);

      case 'bank.reconcile':
        return ['ACCOUNTANT', 'PRINCIPAL', 'HEADMASTER'].includes(user.role);

      default:
        throw new ForbiddenException(`Access denied for permission: ${requiredPermission}`);
    }
  }
}
