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

export type NoticePermissionAction = 'notice.read' | 'notice.publish' | 'notice.approve';

export const NOTICE_PERMISSION_KEY = 'notice_permission_action';
export const RequireNoticePermission = (action: NoticePermissionAction) =>
  SetMetadata(NOTICE_PERMISSION_KEY, action);

const APPROVER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
]);

const PUBLISHER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'HEADMASTER',
  'ADMIN',
  'TEACHER',
  'CLASS_TEACHER',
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
export class NoticesPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<NoticePermissionAction>(
      NOTICE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: NoticePermissionAction = requiredAction || 'notice.read';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (action === 'notice.approve') {
      if (!APPROVER_ROLES.has(role)) {
        throw new ForbiddenException(
          'Access denied: You lack permission to approve or reject notices',
        );
      }
      return true;
    }

    if (action === 'notice.publish') {
      if (!PUBLISHER_ROLES.has(role)) {
        throw new ForbiddenException(
          'Access denied: You lack permission to create or publish notices',
        );
      }
      return true;
    }

    if (action === 'notice.read') {
      if (!ALL_ROLES.has(role) && role !== '') {
        throw new ForbiddenException('Access denied: Unauthorized role');
      }
      return true;
    }

    return true;
  }
}
