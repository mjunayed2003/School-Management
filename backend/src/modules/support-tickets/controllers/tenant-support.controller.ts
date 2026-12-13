import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
import { TenantAuthGuard } from '../../../core/tenancy/tenant-auth.guard.js';
import {
  RequireSupportPermission,
  SupportPermissionGuard,
} from '../guards/support-permission.guard.js';
import { SUPPORT_PERMISSIONS } from '../support-tickets.constants.js';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard.js';
import { TenantSupportService } from '../services/tenant-support.service.js';
import { createTicketSchema, listTicketsQuerySchema } from '../dto/create-ticket.dto.js';
import { tenantCreateTicketMessageSchema } from '../dto/ticket-message.dto.js';
import { submitSatisfactionRatingSchema } from '../dto/satisfaction-rating.dto.js';
import type { RequestWithPrincipal } from '../support-tickets.types.js';

function parseOrBadRequest<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestException({
      message: result.error.issues[0]?.message || 'Validation failed',
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

@Controller(['support/tickets', 'api/v1/support/tickets'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, SupportPermissionGuard)
export class TenantSupportController {
  constructor(private readonly supportService: TenantSupportService) {}

  @Post()
  @RequireSupportPermission(SUPPORT_PERMISSIONS.CREATE)
  async createTicket(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = parseOrBadRequest(createTicketSchema, body);
    return this.supportService.createTicket(req.user!.tenantId, validated, req.user!.userId);
  }

  @Get()
  @RequireSupportPermission(SUPPORT_PERMISSIONS.READ)
  async listTickets(@Query() rawQuery: Record<string, unknown>, @Req() req: RequestWithPrincipal) {
    const query = parseOrBadRequest(listTicketsQuerySchema, rawQuery);
    return this.supportService.listTickets(req.user!.tenantId, {
      status: query.status,
      category: query.category,
      page: query.page,
      limit: query.limit,
    });
  }

  @Get(':id')
  @RequireSupportPermission(SUPPORT_PERMISSIONS.READ)
  async getTicket(@Param('id', ParseUUIDPipe) id: string, @Req() req: RequestWithPrincipal) {
    return this.supportService.getTicketDetails(req.user!.tenantId, id);
  }

  @Post(':id/messages')
  @RequireSupportPermission(SUPPORT_PERMISSIONS.CREATE)
  async postMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = parseOrBadRequest(tenantCreateTicketMessageSchema, body);
    return this.supportService.postMessage(req.user!.tenantId, id, validated, req.user!.userId);
  }

  @Post(':id/rate')
  @RequireSupportPermission(SUPPORT_PERMISSIONS.READ)
  async rateSatisfaction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = parseOrBadRequest(submitSatisfactionRatingSchema, body);
    return this.supportService.rateSatisfaction(
      req.user!.tenantId,
      id,
      validated,
      req.user!.userId,
    );
  }
}
