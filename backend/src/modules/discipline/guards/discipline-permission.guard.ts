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

export type DisciplinePermissionAction = 'discipline.read' | 'discipline.write';

export const DISCIPLINE_PERMISSION_KEY = 'discipline_permission_action';
export const RequireDisciplinePermission = (action: DisciplinePermissionAction) =>
  SetMetadata(DISCIPLINE_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'HEADMASTER',
  'VICE_PRINCIPAL',
]);
const STAFF_WRITE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'TEACHER',
  'CLASS_TEACHER',
]);
const READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'TEACHER',
  'CLASS_TEACHER',
  'GUARDIAN',
  'STUDENT',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class DisciplinePermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<DisciplinePermissionAction>(
      DISCIPLINE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: DisciplinePermissionAction = requiredAction || 'discipline.read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (ADMIN_ROLES.has(role)) {
      return true;
    }

    if (action === 'discipline.read' && READ_ROLES.has(role)) {
      return true;
    }

    if (action === 'discipline.write' && STAFF_WRITE_ROLES.has(role)) {
      return true;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
