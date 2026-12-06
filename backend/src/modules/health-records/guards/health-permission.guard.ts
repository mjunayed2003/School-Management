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

export type HealthPermissionAction = 'health.read' | 'health.write' | 'health.emergency';

export const HEALTH_PERMISSION_KEY = 'health_permission_action';
export const RequireHealthPermission = (action: HealthPermissionAction) =>
  SetMetadata(HEALTH_PERMISSION_KEY, action);

const ADMIN_AND_HEALTH_STAFF = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'NURSE',
  'HEALTH_OFFICER',
]);

const EMERGENCY_READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'NURSE',
  'HEALTH_OFFICER',
  'CLASS_TEACHER',
  'GUARDIAN',
]);

const FULL_READ_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'ADMIN',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'NURSE',
  'HEALTH_OFFICER',
  'GUARDIAN',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class HealthPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<HealthPermissionAction>(
      HEALTH_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: HealthPermissionAction = requiredAction || 'health.read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (ADMIN_AND_HEALTH_STAFF.has(role)) {
      return true;
    }

    if (action === 'health.emergency' && EMERGENCY_READ_ROLES.has(role)) {
      return true;
    }

    if (action === 'health.read' && FULL_READ_ROLES.has(role)) {
      return true;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
