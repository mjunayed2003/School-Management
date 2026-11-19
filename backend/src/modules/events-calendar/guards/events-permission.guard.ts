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

export type EventPermissionAction = 'event.read' | 'event.manage';

export const EVENT_PERMISSION_KEY = 'event_permission_action';
export const RequireEventPermission = (action: EventPermissionAction) =>
  SetMetadata(EVENT_PERMISSION_KEY, action);

const MANAGER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'STAFF',
]);

const ALL_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'TEACHER',
  'CLASS_TEACHER',
  'STAFF',
  'STUDENT',
  'GUARDIAN',
  'ACCOUNTANT',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class EventsPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<EventPermissionAction>(
      EVENT_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: EventPermissionAction = requiredAction || 'event.read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (action === 'event.manage') {
      if (!MANAGER_ROLES.has(role)) {
        throw new ForbiddenException(
          'Access denied: You lack permission to manage calendar events',
        );
      }
      return true;
    }

    if (action === 'event.read') {
      if (!ALL_ROLES.has(role) && role !== '') {
        throw new ForbiddenException('Access denied: Unauthorized role');
      }
      return true;
    }

    return true;
  }
}
