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
import { TenantDbService } from '../../../core/database/tenant-db.service.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';

export type RequiredExamPermission =
  | 'exam.manage'
  | 'marks.enter'
  | 'marks.review'
  | 'results.publish'
  | 'results.amend'
  | 'results.read';

export const EXAM_PERMISSION_KEY = 'exam_permission';
export const RequireExamPermission = (permission: RequiredExamPermission) =>
  SetMetadata(EXAM_PERMISSION_KEY, permission);

interface RequestWithUser extends Request {
  user?: AuthenticatedPrincipal;
}

@Injectable()
export class ExamPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(TenantDbService)
    private readonly tenantDb: TenantDbService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission = this.reflector.getAllAndOverride<RequiredExamPermission>(
      EXAM_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user || !user.tenantId) {
      throw new ForbiddenException('Access denied: Authentication context missing');
    }

    // Role-based fast check
    const role = (user.role ?? '').toUpperCase();
    if (role === 'SUPER_ADMIN' || role === 'OWNER') {
      return true;
    }

    if (role === 'PRINCIPAL' || role === 'ADMIN') {
      return true;
    }

    if (requiredPermission === 'results.read') {
      if (
        role === 'TEACHER' ||
        role === 'CLASS_TEACHER' ||
        role === 'STUDENT' ||
        role === 'GUARDIAN'
      ) {
        return true;
      }
    }
    if (requiredPermission === 'marks.enter') {
      if (role === 'TEACHER' || role === 'CLASS_TEACHER') {
        return true;
      }
    }
    if (requiredPermission === 'marks.review') {
      if (role === 'CLASS_TEACHER' || role === 'PRINCIPAL') {
        return true;
      }
    }

    // Query database for explicit permissions granted through roles
    const hasPermission = await this.tenantDb.run(user.tenantId, async (tx) => {
      const userRoles = await tx.userRole.findMany({
        where: {
          tenantId: user.tenantId,
          userId: user.userId,
        },
        include: {
          role: {
            include: {
              rolePermissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      });

      for (const ur of userRoles) {
        for (const rp of ur.role.rolePermissions) {
          if (rp.permission.code === requiredPermission) {
            return true;
          }
        }
      }
      return false;
    });

    if (!hasPermission) {
      throw new ForbiddenException(
        `Access denied: Missing required permission '${requiredPermission}'`,
      );
    }

    return true;
  }
}
