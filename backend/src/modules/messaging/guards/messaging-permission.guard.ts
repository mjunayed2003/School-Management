import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export const MESSAGING_PERMISSION_KEY = 'MESSAGING_PERMISSION';
export const RequireMessagingPermission = (
  permission: 'message.send' | 'message.read' | 'message.moderate',
) => SetMetadata(MESSAGING_PERMISSION_KEY, permission);

const MODERATOR_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
]);

const SEND_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'TEACHER',
  'STAFF',
  'GUARDIAN',
  'STUDENT',
]);

const READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'TEACHER',
  'STAFF',
  'GUARDIAN',
  'STUDENT',
]);

@Injectable()
export class MessagingPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermission = this.reflector.getAllAndOverride<string>(MESSAGING_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredPermission) {
      return true;
    }

    const req = context.switchToHttp().getRequest<Request & { user?: AuthenticatedPrincipal }>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    switch (requiredPermission) {
      case 'message.moderate': {
        if (!MODERATOR_ROLES.has(role)) {
          throw new ForbiddenException(
            'Access denied: You lack permission to moderate conversations',
          );
        }
        return true;
      }

      case 'message.send': {
        if (!SEND_ROLES.has(role)) {
          throw new ForbiddenException('Access denied: You lack permission to send messages');
        }
        return true;
      }

      case 'message.read': {
        if (!READ_ROLES.has(role)) {
          throw new ForbiddenException('Access denied: You lack permission to read messages');
        }
        return true;
      }

      default:
        return false;
    }
  }
}
