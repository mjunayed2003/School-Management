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

export type LibraryPermissionAction = 'library.read' | 'library.manage' | 'library.issue';

export const LIBRARY_PERMISSION_KEY = 'library_permission_action';
export const RequireLibraryPermission = (action: LibraryPermissionAction) =>
  SetMetadata(LIBRARY_PERMISSION_KEY, action);

const ADMIN_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'LIBRARIAN',
]);

const ISSUE_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'LIBRARIAN',
  'STAFF',
  'ACADEMIC_COORDINATOR',
]);

const ALL_ROLES = new Set([
  'SUPER_ADMIN',
  'OWNER',
  'PRINCIPAL',
  'ADMIN',
  'HEADMASTER',
  'LIBRARIAN',
  'VICE_PRINCIPAL',
  'TEACHER',
  'STAFF',
  'ACADEMIC_COORDINATOR',
  'STUDENT',
  'GUARDIAN',
]);

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class LibraryPermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredAction = this.reflector.getAllAndOverride<LibraryPermissionAction>(
      LIBRARY_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const action: LibraryPermissionAction = requiredAction || 'library.read';
    const req = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const principal = req.user;

    if (!principal) {
      throw new ForbiddenException('Authentication required');
    }

    const role = principal.role;
    const perms = new Set(principal.permissions ?? []);

    switch (action) {
      case 'library.manage':
        if (!ADMIN_ROLES.has(role) && !perms.has('library.manage')) {
          throw new ForbiddenException(
            `Role ${role} is not authorized for library catalog & stock management (${action})`,
          );
        }
        return true;

      case 'library.issue':
        if (
          !ISSUE_ROLES.has(role) &&
          !perms.has('library.circulate') &&
          !perms.has('library.issue') &&
          !perms.has('library.manage')
        ) {
          throw new ForbiddenException(
            `Role ${role} is not authorized for book circulation (${action})`,
          );
        }
        return true;

      case 'library.read':
      default:
        if (
          !ALL_ROLES.has(role) &&
          !perms.has('library.read') &&
          !perms.has('library.manage') &&
          !perms.has('library.circulate')
        ) {
          throw new ForbiddenException(
            `Role ${role} is not authorized to access library catalog (${action})`,
          );
        }
        return true;
    }
  }
}
