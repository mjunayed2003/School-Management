import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../database/prisma.service.js';
import { REQUIRED_FEATURE_KEY } from '../decorators/require-feature.decorator.js';
import { AuthenticatedUser } from './jwt-auth.guard.js';

@Injectable()
export class SubscriptionFeatureGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.getAllAndOverride<string>(
      REQUIRED_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthenticatedUser;

    if (!user || !user.schoolId) {
      throw new UnauthorizedException('Authentication required');
    }

    if (user.isSuperAdmin) {
      return true;
    }

    // 1. Check request cache to avoid duplicate DB calls
    let features: string[] | undefined = request._cachedPlanFeatures;

    if (!features) {
      const subscription = await this.prisma.raw.subscription.findFirst({
        where: {
          schoolId: user.schoolId,
          status: {
            in: ['TRIALING', 'ACTIVE', 'PAST_DUE'],
          },
        },
        include: {
          plan: {
            include: {
              features: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!subscription) {
        throw new ForbiddenException(
          'No active subscription found for this school',
        );
      }

      features = subscription.plan.features.map((f) => f.featureKey);
      request._cachedPlanFeatures = features;
    }

    if (!features.includes(requiredFeature)) {
      throw new ForbiddenException(
        `Feature '${requiredFeature}' is not included in your current subscription plan. Please upgrade to access this module.`,
      );
    }

    return true;
  }
}

