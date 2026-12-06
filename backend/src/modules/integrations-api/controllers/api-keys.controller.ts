import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { createApiKeySchema, revokeApiKeySchema, rotateApiKeySchema } from '../dto/api-key.dto.js';
import { INTEGRATION_PERMISSIONS } from '../integrations-api.constants.js';
import { ApiKeyAuthService } from '../services/api-key-auth.service.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

function assertCanManageApiKeys(user?: AuthenticatedPrincipal) {
  if (!user) {
    throw new ForbiddenException('Authentication required');
  }
  const role = (user.role ?? '').toUpperCase();
  if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL' || role === 'HEADMASTER') {
    return;
  }
  const permissions = user.permissions ?? [];
  if (!permissions.includes(INTEGRATION_PERMISSIONS.APIKEY_MANAGE)) {
    throw new ForbiddenException(
      `Missing required permission '${INTEGRATION_PERMISSIONS.APIKEY_MANAGE}'`,
    );
  }
}

@Controller(['integrations/api-keys', 'api/v1/integrations/api-keys'])
@UseGuards(JwtAuthGuard, TenantAuthGuard)
export class ApiKeysController {
  constructor(private readonly apiKeyAuthService: ApiKeyAuthService) {}

  @Post()
  async createApiKey(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    assertCanManageApiKeys(req.user);
    const validated = createApiKeySchema.parse(body);
    return this.apiKeyAuthService.createApiKey(req.user!.tenantId, req.user!.userId, validated);
  }

  @Get()
  async listApiKeys(@Req() req: RequestWithPrincipal) {
    assertCanManageApiKeys(req.user);
    return this.apiKeyAuthService.listApiKeys(req.user!.tenantId);
  }

  @Post(':id/rotate')
  async rotateApiKey(
    @Param('id', ParseUUIDPipe) apiKeyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    assertCanManageApiKeys(req.user);
    const validated = rotateApiKeySchema.parse(body);
    return this.apiKeyAuthService.rotateApiKey(
      req.user!.tenantId,
      req.user!.userId,
      apiKeyId,
      validated,
    );
  }

  @Delete(':id')
  async revokeApiKey(
    @Param('id', ParseUUIDPipe) apiKeyId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    assertCanManageApiKeys(req.user);
    const validated = revokeApiKeySchema.parse(body || {});
    return this.apiKeyAuthService.revokeApiKey(
      req.user!.tenantId,
      req.user!.userId,
      apiKeyId,
      validated,
    );
  }
}
