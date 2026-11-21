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

export const SCHOLARSHIP_PERMISSION_KEY = 'scholarship_permission';
export const RequireScholarshipPermission = (permission: string) =>
  SetMetadata(SCHOLARSHIP_PERMISSION_KEY, permission);

interface RequestWithUser {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class ScholarshipPermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(
      SCHOLARSHIP_PERMISSION_KEY,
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
      case 'scholarship.read':
        return ['PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT', 'TEACHER', 'STUDENT', 'GUARDIAN'].includes(user.role);

      case 'scholarship.apply':
        return ['STUDENT', 'GUARDIAN', 'PRINCIPAL', 'HEADMASTER', 'ACCOUNTANT'].includes(user.role);

      case 'scholarship.manage':
        return ['PRINCIPAL', 'HEADMASTER'].includes(user.role);

      default:
        throw new ForbiddenException(`Access denied for permission: ${requiredPermission}`);
    }
  }
}
