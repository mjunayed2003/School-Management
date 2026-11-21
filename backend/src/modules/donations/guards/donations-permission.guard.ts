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

export const DONATION_PERMISSION_KEY = 'donation_permission';
export const RequireDonationPermission = (permission: string) =>
  SetMetadata(DONATION_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class DonationPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(
      DONATION_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN') {
      return true;
    }

    switch (requiredPermission) {
      case 'donation.read':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT', 'TEACHER'].includes(user.role);

      case 'donation.manage':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT'].includes(user.role);

      case 'fund.report':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT', 'AUDITOR'].includes(user.role);

      default:
        throw new ForbiddenException(`Access denied for permission: ${requiredPermission}`);
    }
  }
}
