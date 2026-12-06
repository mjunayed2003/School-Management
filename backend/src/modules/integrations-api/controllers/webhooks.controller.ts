import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../../core/tenancy/tenant-context.interface.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { createWebhookSchema, testWebhookSchema, updateWebhookSchema } from '../dto/webhook.dto.js';
import { INTEGRATION_PERMISSIONS, type WebhookEventType } from '../integrations-api.constants.js';
import { WebhookDispatcherService } from '../services/webhook-dispatcher.service.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

function assertCanManageWebhooks(user?: AuthenticatedPrincipal) {
  if (!user) {
    throw new ForbiddenException('Authentication required');
  }
  const role = (user.role ?? '').toUpperCase();
  if (role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'PRINCIPAL' || role === 'HEADMASTER') {
    return;
  }
  const permissions = user.permissions ?? [];
  if (!permissions.includes(INTEGRATION_PERMISSIONS.WEBHOOK_MANAGE)) {
    throw new ForbiddenException(
      `Missing required permission '${INTEGRATION_PERMISSIONS.WEBHOOK_MANAGE}'`,
    );
  }
}

@Controller(['integrations/webhooks', 'api/v1/integrations/webhooks'])
@UseGuards(JwtAuthGuard, TenantAuthGuard)
export class WebhooksController {
  constructor(private readonly webhookService: WebhookDispatcherService) {}

  @Post()
  async createEndpoint(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    assertCanManageWebhooks(req.user);
    const validated = createWebhookSchema.parse(body);
    return this.webhookService.createEndpoint(req.user!.tenantId, req.user!.userId, validated);
  }

  @Get()
  async listEndpoints(@Req() req: RequestWithPrincipal) {
    assertCanManageWebhooks(req.user);
    return this.webhookService.listEndpoints(req.user!.tenantId);
  }

  @Get('deliveries')
  async listDeliveries(@Req() req: RequestWithPrincipal) {
    assertCanManageWebhooks(req.user);
    return this.webhookService.listDeliveries(req.user!.tenantId);
  }

  @Put(':id')
  async updateEndpoint(
    @Param('id', ParseUUIDPipe) endpointId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    assertCanManageWebhooks(req.user);
    const validated = updateWebhookSchema.parse(body);
    return this.webhookService.updateEndpoint(
      req.user!.tenantId,
      req.user!.userId,
      endpointId,
      validated,
    );
  }

  @Post(':id/rotate-secret')
  async rotateSecret(
    @Param('id', ParseUUIDPipe) endpointId: string,
    @Req() req: RequestWithPrincipal,
  ) {
    assertCanManageWebhooks(req.user);
    return this.webhookService.rotateSecret(req.user!.tenantId, req.user!.userId, endpointId);
  }

  @Post(':id/test')
  async testEndpoint(
    @Param('id', ParseUUIDPipe) endpointId: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    assertCanManageWebhooks(req.user);
    const validated = testWebhookSchema.parse(body || {});
    const count = await this.webhookService.dispatchEvent(
      req.user!.tenantId,
      validated.eventType as WebhookEventType,
      {
        testPing: true,
        endpointId,
        message: 'This is a test webhook delivery from Smart Campus Management Platform',
        timestamp: new Date().toISOString(),
      },
    );

    return {
      success: true,
      deliveredToEndpointsCount: count,
      message: 'Test event queued and dispatched successfully.',
    };
  }
}
