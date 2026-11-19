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

export type FormFillupPermissionAction =
  | 'formfillup.submit'
  | 'formfillup.review'
  | 'formfillup.export'
  | 'admitcard.issue'
  | 'formfillup.read';

export const FORM_FILLUP_PERMISSION_KEY = 'form_fillup_permission_action';
export const RequireFormFillupPermission = (action: FormFillupPermissionAction) =>
  SetMetadata(FORM_FILLUP_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN']);
const REVIEWER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'EXAM_CONTROLLER',
  'STAFF',
]);
const EXPORTER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'EXAM_CONTROLLER',
]);
const ISSUER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'EXAM_CONTROLLER',
  'STAFF',
]);
const SUBMITTER_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'TEACHER',
  'STAFF',
  'GUARDIAN',
  'STUDENT',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class FormFillupPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<FormFillupPermissionAction>(
      FORM_FILLUP_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: FormFillupPermissionAction = requiredAction || 'formfillup.read';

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
      case 'formfillup.read':
        return true;
      case 'formfillup.submit':
        if (SUBMITTER_ROLES.has(role)) return true;
        break;
      case 'formfillup.review':
        if (REVIEWER_ROLES.has(role)) return true;
        break;
      case 'formfillup.export':
        if (EXPORTER_ROLES.has(role)) return true;
        break;
      case 'admitcard.issue':
        if (ISSUER_ROLES.has(role)) return true;
        break;
      default:
        break;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
