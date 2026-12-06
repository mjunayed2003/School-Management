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
import { FeatureFlagsService } from '../../../core/feature-flags/feature-flags.service.js';
import type { KgPermissionAction } from '../kg.types.js';

export const KG_PERMISSION_KEY = 'KG_PERMISSION_KEY';
export const RequireKgPermission = (action: KgPermissionAction) =>
  SetMetadata(KG_PERMISSION_KEY, action);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class KgPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(FeatureFlagsService)
    private readonly featureFlagsService: FeatureFlagsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredAction = this.reflector.getAllAndOverride<KgPermissionAction>(KG_PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const tenantId = principal.tenantId;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context required');
    }

    // 1. Enforce feature flag check: Tenant must have 'KG' feature enabled
    const isKgEnabled = await this.featureFlagsService.isFeatureEnabled(tenantId, 'KG');
    if (!isKgEnabled) {
      throw new ForbiddenException('Kindergarten (KG) module is not enabled for this institution');
    }

    if (!requiredAction) {
      return true;
    }

    const role = (principal.role ?? '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'OWNER') {
      return true;
    }

    // Role-based defaults
    switch (requiredAction) {
      case 'kg.diary.write':
        if (
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER'
        ) {
          return true;
        }
        break;

      case 'kg.diary.read':
        if (
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'GUARDIAN' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER' ||
          role === 'STAFF'
        ) {
          return true;
        }
        break;

      case 'kg.assess':
        if (
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER'
        ) {
          return true;
        }
        break;

      case 'kg.media.upload':
        if (
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER'
        ) {
          return true;
        }
        break;

      case 'kg.media.read':
        if (
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'GUARDIAN' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER'
        ) {
          return true;
        }
        break;

      case 'kg.pickup.manage':
        if (
          role === 'GUARDIAN' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER'
        ) {
          return true;
        }
        break;

      case 'kg.pickup.verify':
        if (
          role === 'TEACHER' ||
          role === 'CLASS_TEACHER' ||
          role === 'STAFF' ||
          role === 'ADMIN' ||
          role === 'PRINCIPAL' ||
          role === 'HEADMASTER'
        ) {
          return true;
        }
        break;
    }

    throw new ForbiddenException(`Insufficient permissions: requires ${requiredAction}`);
  }
}
