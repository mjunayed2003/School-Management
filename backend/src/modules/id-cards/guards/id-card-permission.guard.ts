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

export type IdCardPermissionAction = 'idcard.generate';

export const ID_CARD_PERMISSION_KEY = 'id_card_permission_action';
export const RequireIdCardPermission = (action: IdCardPermissionAction = 'idcard.generate') =>
  SetMetadata(ID_CARD_PERMISSION_KEY, action);

const ALLOWED_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'STAFF',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class IdCardPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<IdCardPermissionAction>(
      ID_CARD_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: IdCardPermissionAction = requiredAction || 'idcard.generate';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    if (ALLOWED_ROLES.has(role)) {
      return true;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
