import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import { ConfigService } from '../../../core/config/config.service.js';

@Injectable()
export class PlatformCorsGuard implements CanActivate {
  private readonly platformFrontendOrigin: string;
  private readonly corsOrigins: string[];

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    this.platformFrontendOrigin = this.config.get('platformFrontendOrigin');
    this.corsOrigins = this.config.get('corsOrigins');
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const origin = req.headers.origin;

    // Requests without origin header (e.g. CLI, curl, automated jobs) are allowed
    if (!origin) {
      return true;
    }

    // If a dedicated platform origin is configured, enforce strict match
    if (this.platformFrontendOrigin && this.platformFrontendOrigin.length > 0) {
      if (origin === this.platformFrontendOrigin) {
        return true;
      }
      throw new ForbiddenException(`Origin '${origin}' not permitted for platform access`);
    }

    // Otherwise, fallback to configured system CORS origins
    if (this.corsOrigins.includes(origin)) {
      return true;
    }

    throw new ForbiddenException(`Origin '${origin}' not permitted for platform access`);
  }
}
