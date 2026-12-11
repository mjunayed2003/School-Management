import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export type TimetablePermissionAction =
  'timetable.read' | 'timetable.manage' | 'timetable.publish' | 'substitute.assign';

export const TIMETABLE_PERMISSION_KEY = 'timetable_permission_action';
export const RequireTimetablePermission = (action: TimetablePermissionAction) =>
  SetMetadata(TIMETABLE_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN', 'HEADMASTER']);
const MANAGER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'VICE_PRINCIPAL',
  'STAFF',
  'ACADEMIC_COORDINATOR',
]);
const PUBLISHER_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN', 'HEADMASTER']);
const SUBSTITUTE_ASSIGNER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'VICE_PRINCIPAL',
  'STAFF',
  'ACADEMIC_COORDINATOR',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class TimetablePermissionGuard implements CanActivate {
  constructor(@Inject(Reflector) private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<TimetablePermissionAction>(
      TIMETABLE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: TimetablePermissionAction = requiredAction || 'timetable.read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (ADMIN_ROLES.has(role)) {
      return true;
    }

    switch (action) {
      case 'timetable.read':
        return true;
      case 'timetable.manage':
        if (MANAGER_ROLES.has(role)) return true;
        break;
      case 'timetable.publish':
        if (PUBLISHER_ROLES.has(role)) return true;
        break;
      case 'substitute.assign':
        if (SUBSTITUTE_ASSIGNER_ROLES.has(role)) return true;
        break;
      default:
        break;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
