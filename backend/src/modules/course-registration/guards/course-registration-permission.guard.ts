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

export type CourseRegistrationPermissionAction = 'registration.self' | 'registration.manage';

export const COURSE_REGISTRATION_PERMISSION_KEY = 'course_registration_permission_action';
export const RequireRegistrationPermission = (action: CourseRegistrationPermissionAction) =>
  SetMetadata(COURSE_REGISTRATION_PERMISSION_KEY, action);

const REGISTRATION_MANAGERS = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ADMIN',
  'DEAN',
  'HEAD_OF_DEPARTMENT',
  'ADVISOR',
  'TEACHER',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class CourseRegistrationPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<CourseRegistrationPermissionAction>(
      COURSE_REGISTRATION_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredAction) {
      return true;
    }

    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('User context missing');
    }

    const role = (user.role ?? '').toUpperCase();

    if (role === 'SUPER_ADMIN' || role === 'OWNER') {
      return true;
    }

    switch (requiredAction) {
      case 'registration.self': {
        const allowed = role === 'STUDENT' || REGISTRATION_MANAGERS.has(role);
        if (!allowed) {
          throw new ForbiddenException('Forbidden: Requires registration.self permission');
        }
        return true;
      }
      case 'registration.manage': {
        if (!REGISTRATION_MANAGERS.has(role)) {
          throw new ForbiddenException('Forbidden: Requires registration.manage permission');
        }
        return true;
      }
      default:
        return false;
    }
  }
}
