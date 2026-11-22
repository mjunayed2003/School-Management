import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import {
  INTEGRATION_HEADERS,
  type ApiKeyScope,
} from '../integrations-api.constants.js';
import type { ApiKeyPrincipal } from '../integrations-api.types.js';
import { ApiKeyAuthService } from '../services/api-key-auth.service.js';

export const API_KEY_SCOPE_KEY = 'api_key_scope';
export const RequireApiKeyScope = (scope: ApiKeyScope) =>
  SetMetadata(API_KEY_SCOPE_KEY, scope);

interface RequestWithApiKey extends Request {
  user?: ApiKeyPrincipal;
}

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    @Inject(Reflector)
    private readonly reflector: Reflector,
    @Inject(ApiKeyAuthService)
    private readonly apiKeyAuthService: ApiKeyAuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestWithApiKey>();
    const path = request.path || request.url;

    // RULE: API keys can NEVER reach /platform or any platform admin functions
    if (path.startsWith('/platform')) {
      throw new ForbiddenException(
        'Access denied: API keys are strictly forbidden from accessing /platform administrative endpoints.',
      );
    }

    // Extract API key from header: 'x-api-key' or 'Authorization: Bearer sc_...'
    const headerKey = request.headers[INTEGRATION_HEADERS.API_KEY] as string | undefined;
    let rawKey = headerKey;

    if (!rawKey) {
      const authHeader = request.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7).trim();
        if (token.startsWith('sc_live_') || token.startsWith('sc_test_')) {
          rawKey = token;
        }
      }
    }

    if (!rawKey) {
      throw new UnauthorizedException(
        'Missing API key. Provide your key in the x-api-key header or Authorization: Bearer sc_...',
      );
    }

    // Extract client IP
    const clientIp =
      (request.headers?.['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      request.ip ||
      request.socket?.remoteAddress ||
      '127.0.0.1';

    // Validate key
    const principal = await this.apiKeyAuthService.validateApiKey(rawKey, clientIp);
    request.user = principal;

    // Check required scope
    const requiredScope = this.reflector.getAllAndOverride<ApiKeyScope>(
      API_KEY_SCOPE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredScope) {
      if (!principal.scopes.includes(requiredScope)) {
        throw new ForbiddenException(
          `Access denied: API key lacks required scope '${requiredScope}'. Available scopes on key: ${principal.scopes.join(', ')}`,
        );
      }
    }

    return true;
  }
}
