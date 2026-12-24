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
  private readonly platformDomain: string;
  private readonly corsOrigins: string[];

  constructor(@Inject(ConfigService) private readonly config: ConfigService) {
    this.platformFrontendOrigin = (this.config.get('platformFrontendOrigin') ?? '').trim();
    this.platformDomain = (this.config.get('platformDomain') ?? '').trim().toLowerCase();
    this.corsOrigins = this.config.get('corsOrigins') ?? [];
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const origin = req.headers.origin;

    // Requests without origin header (e.g. CLI, curl, automated jobs) are allowed
    if (!origin) {
      return true;
    }

    // If a dedicated platform origin is configured, enforce strict match
    if (this.platformFrontendOrigin.length > 0) {
      if (origin === this.platformFrontendOrigin) {
        return true;
      }
      throw new ForbiddenException(`Origin '${origin}' not permitted for platform access`);
    }

    // Allow configured HTTPS platform domain (mirrors security.config.ts CORS policy)
    if (this.platformDomain.length > 0 && origin === `https://${this.platformDomain}`) {
      return true;
    }

    // Otherwise, fallback to configured system CORS origins
    if (this.corsOrigins.includes(origin)) {
      return true;
    }

    throw new ForbiddenException(`Origin '${origin}' not permitted for platform access`);
  }
}
