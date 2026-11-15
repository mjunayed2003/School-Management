import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { FeatureFlagsService } from './feature-flags.service.js';
import { REQUIRED_FEATURE_KEY } from './requires-feature.decorator.js';

interface RequestWithPrincipal extends Request {
  user?: {
    tenantId?: string;
    sub?: string;
    id?: string;
  };
}

@Injectable()
export class RequiresFeatureGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(FeatureFlagsService)
    private readonly featureFlagsService: FeatureFlagsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRED_FEATURE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredFeature) {
      return true; // No feature flag requirement declared on route or class
    }

    const request = context.switchToHttp().getRequest<RequestWithPrincipal>();
    const tenantId = request.user?.tenantId;

    if (!tenantId) {
      throw new UnauthorizedException(
        'Authentication token containing verified tenant context is required to evaluate feature flags',
      );
    }

    const isEnabled = await this.featureFlagsService.isFeatureEnabled(tenantId, requiredFeature);

    if (!isEnabled) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'FEATURE_DISABLED',
        message: `Feature '${requiredFeature}' is disabled for your subscription tier or tenant configuration.`,
      });
    }

    return true;
  }
}
