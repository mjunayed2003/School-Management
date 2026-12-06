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

export type CounselingPermissionAction =
  'counseling.read' | 'counseling.write' | 'counseling.breakglass';

export const COUNSELING_PERMISSION_KEY = 'counseling_permission_action';
export const RequireCounselingPermission = (action: CounselingPermissionAction) =>
  SetMetadata(COUNSELING_PERMISSION_KEY, action);

const WRITE_ROLES = new Set(['COUNSELOR', 'SUPER_ADMIN']);
const BREAK_GLASS_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
]);
const READ_ROLES = new Set([
  'COUNSELOR',
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'GUARDIAN',
  'STUDENT',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class CounselingPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<CounselingPermissionAction>(
      COUNSELING_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: CounselingPermissionAction = requiredAction || 'counseling.read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (action === 'counseling.write') {
      if (WRITE_ROLES.has(role)) return true;
      throw new ForbiddenException('Only counselors may create or modify counseling notes');
    }

    if (action === 'counseling.breakglass') {
      if (BREAK_GLASS_ROLES.has(role)) return true;
      throw new ForbiddenException(
        'Only principals and executive leadership can request break-glass access',
      );
    }

    if (action === 'counseling.read') {
      if (READ_ROLES.has(role)) return true;
      throw new ForbiddenException('Access denied to counseling records');
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
