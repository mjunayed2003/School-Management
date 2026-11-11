import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../database/prisma.service.js';
import {
  REQUIRED_PERMISSION_KEY,
  RequiredPermission,
} from '../decorators/require-permission.decorator.js';
import { AuthenticatedUser } from './jwt-auth.guard.js';

@Injectable()
export class RbacGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermission =
      this.reflector.getAllAndOverride<RequiredPermission>(
        REQUIRED_PERMISSION_KEY,
        [context.getHandler(), context.getClass()],
      );

    if (!requiredPermission) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser;

    if (!user || !user.userId) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.isSuperAdmin) {
      return true;
    }

    // Check if any of user's roles in this school has the required permission
    const hasPermission = await this.prisma.raw.userRole.findFirst({
      where: {
        userId: user.userId,
        role: {
          schoolId: user.schoolId,
          rolePermissions: {
            some: {
              permission: {
                module: requiredPermission.module,
                action: requiredPermission.action,
              },
            },
          },
        },
      },
    });

    if (!hasPermission) {
      throw new ForbiddenException(
        `Access denied: Missing '${requiredPermission.module}:${requiredPermission.action}' permission`,
      );
    }

    return true;
  }
}

