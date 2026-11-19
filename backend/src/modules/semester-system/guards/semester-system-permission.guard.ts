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

export type SemesterSystemPermissionAction =
  'program.manage' | 'course.manage' | 'semester.results.publish' | 'transcript.issue';

export const SEMESTER_SYSTEM_PERMISSION_KEY = 'semester_system_permission_action';
export const RequireSemesterSystemPermission = (action: SemesterSystemPermissionAction) =>
  SetMetadata(SEMESTER_SYSTEM_PERMISSION_KEY, action);

const PROGRAM_MANAGERS = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ADMIN',
  'DEAN',
  'HEAD_OF_DEPARTMENT',
]);

const COURSE_MANAGERS = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ADMIN',
  'DEAN',
  'HEAD_OF_DEPARTMENT',
  'TEACHER',
]);

const RESULTS_PUBLISHERS = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ADMIN',
  'CONTROLLER_OF_EXAMINATIONS',
  'EXAM_CONTROLLER',
]);

const TRANSCRIPT_ISSUERS = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'VICE_PRINCIPAL',
  'ADMIN',
  'REGISTRAR',
  'CONTROLLER_OF_EXAMINATIONS',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class SemesterSystemPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<SemesterSystemPermissionAction>(
      SEMESTER_SYSTEM_PERMISSION_KEY,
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
      case 'program.manage': {
        if (!PROGRAM_MANAGERS.has(role)) {
          throw new ForbiddenException('Forbidden: Requires program.manage permission');
        }
        return true;
      }
      case 'course.manage': {
        if (!COURSE_MANAGERS.has(role)) {
          throw new ForbiddenException('Forbidden: Requires course.manage permission');
        }
        return true;
      }
      case 'semester.results.publish': {
        if (!RESULTS_PUBLISHERS.has(role)) {
          throw new ForbiddenException('Forbidden: Requires semester.results.publish permission');
        }
        return true;
      }
      case 'transcript.issue': {
        if (!TRANSCRIPT_ISSUERS.has(role)) {
          throw new ForbiddenException('Forbidden: Requires transcript.issue permission');
        }
        return true;
      }
      default:
        return false;
    }
  }
}
