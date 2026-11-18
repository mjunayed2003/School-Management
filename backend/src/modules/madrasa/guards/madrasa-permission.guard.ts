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

export type MadrasaPermissionAction =
  | 'madrasa.hifz.read'
  | 'madrasa.hifz.write'
  | 'hostel.manage'
  | 'hostel.read'
  | 'hostel.outpass.approve'
  | 'hostel.visitor.log';

export const MADRASA_PERMISSION_KEY = 'MADRASA_PERMISSION_KEY';
export const RequireMadrasaPermission = (action: MadrasaPermissionAction) =>
  SetMetadata(MADRASA_PERMISSION_KEY, action);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class MadrasaPermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(FeatureFlagsService)
    private readonly featureFlagsService: FeatureFlagsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredAction = this.reflector.getAllAndOverride<MadrasaPermissionAction>(
      MADRASA_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const tenantId = principal.tenantId;
    if (!tenantId) {
      throw new ForbiddenException('Tenant context required');
    }

    // 1. Enforce feature flag check: Tenant must have 'MADRASA' feature enabled
    const isMadrasaEnabled = await this.featureFlagsService.isFeatureEnabled(tenantId, 'MADRASA');
    if (!isMadrasaEnabled) {
      throw new ForbiddenException('Madrasa module is not enabled for this institution');
    }

    if (!requiredAction) {
      return true;
    }

    const role = (principal.role ?? '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'OWNER') {
      return true;
    }

    // 2. Role-based Permission Mapping
    switch (requiredAction) {
      case 'madrasa.hifz.write':
        if (['TEACHER', 'USTAD', 'ADMIN', 'PRINCIPAL'].includes(role)) return true;
        break;

      case 'madrasa.hifz.read':
        if (
          [
            'TEACHER',
            'USTAD',
            'GUARDIAN',
            'STUDENT',
            'ADMIN',
            'PRINCIPAL',
            'STAFF',
            'ACCOUNTANT',
          ].includes(role)
        ) {
          return true;
        }
        break;

      case 'hostel.manage':
        if (['WARDEN', 'ADMIN', 'PRINCIPAL'].includes(role)) return true;
        break;

      case 'hostel.read':
        if (
          [
            'WARDEN',
            'STAFF',
            'TEACHER',
            'USTAD',
            'GUARDIAN',
            'STUDENT',
            'ADMIN',
            'PRINCIPAL',
          ].includes(role)
        ) {
          return true;
        }
        break;

      case 'hostel.outpass.approve':
        if (['WARDEN', 'ADMIN', 'PRINCIPAL'].includes(role)) return true;
        break;

      case 'hostel.visitor.log':
        if (['WARDEN', 'STAFF', 'GATEKEEPER', 'ADMIN', 'PRINCIPAL'].includes(role)) return true;
        break;
    }

    throw new ForbiddenException(`Insufficient permissions for action: ${requiredAction}`);
  }
}
