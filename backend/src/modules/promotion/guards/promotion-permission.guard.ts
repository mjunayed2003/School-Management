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

export type PromotionPermissionAction = 'promotion.run' | 'promotion.rollback';

export const PROMOTION_PERMISSION_KEY = 'promotion_permission_action';
export const RequirePromotionPermission = (action: PromotionPermissionAction) =>
  SetMetadata(PROMOTION_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'OWNER', 'PRINCIPAL', 'ADMIN', 'HEADMASTER']);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class PromotionPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<PromotionPermissionAction>(
      PROMOTION_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: PromotionPermissionAction = requiredAction || 'promotion.run';

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = (principal.role ?? '').toUpperCase();

    // Administrative roles have full permissions
    if (ADMIN_ROLES.has(role)) {
      return true;
    }

    throw new ForbiddenException(`Missing required permission: ${action}`);
  }
}
