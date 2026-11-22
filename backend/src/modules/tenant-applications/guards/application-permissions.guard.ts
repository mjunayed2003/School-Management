import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { APPLICATION_PERMISSIONS } from '../tenant-applications.constants.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class ApplicationPermissionsGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    if (user.role === 'SUPER_ADMIN') {
      return true;
    }

    const permissions = user.permissions ?? [];

    if (permissions.includes(APPLICATION_PERMISSIONS.MANAGE)) {
      return true;
    }

    if (request.method === 'GET' && permissions.includes(APPLICATION_PERMISSIONS.READ)) {
      return true;
    }

    throw new ForbiddenException(
      'Access denied: platform.applications.read or platform.applications.manage permission required',
    );
  }
}
