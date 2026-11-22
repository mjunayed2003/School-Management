import {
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
import {
  RequireSupportPermission,
  SupportPermissionGuard,
} from '../guards/support-permission.guard.js';
import { SUPPORT_PERMISSIONS } from '../support-tickets.constants.js';
import { TenantSupportService } from '../services/tenant-support.service.js';
import {
  type CreateTicketDto,
  createTicketSchema,
} from '../dto/create-ticket.dto.js';
import {
  type CreateTicketMessageDto,
  createTicketMessageSchema,
} from '../dto/ticket-message.dto.js';
import {
  type SubmitSatisfactionRatingDto,
  submitSatisfactionRatingSchema,
} from '../dto/satisfaction-rating.dto.js';
import type { RequestWithPrincipal } from '../support-tickets.types.js';
import type { TicketStatus } from '@prisma/client';

@Controller('api/v1/support/tickets')
@UseGuards(SupportPermissionGuard)
export class TenantSupportController {
  constructor(private readonly supportService: TenantSupportService) {}

  @Post()
  @RequireSupportPermission(SUPPORT_PERMISSIONS.CREATE)
  async createTicket(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = createTicketSchema.parse(body);
    return this.supportService.createTicket(
      req.user!.tenantId,
      validated,
      req.user!.userId,
    );
  }

  @Get()
  @RequireSupportPermission(SUPPORT_PERMISSIONS.READ)
  async listTickets(
    @Query('status') status?: TicketStatus,
    @Query('category') category?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Req() req?: RequestWithPrincipal,
  ) {
    return this.supportService.listTickets(req!.user!.tenantId, {
      status,
      category,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get(':id')
  @RequireSupportPermission(SUPPORT_PERMISSIONS.READ)
  async getTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.supportService.getTicketDetails(req.user!.tenantId, id);
  }

  @Post(':id/messages')
  @RequireSupportPermission(SUPPORT_PERMISSIONS.CREATE)
  async postMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = createTicketMessageSchema.parse(body);
    return this.supportService.postMessage(
      req.user!.tenantId,
      id,
      validated,
      req.user!.userId,
    );
  }

  @Post(':id/rate')
  @RequireSupportPermission(SUPPORT_PERMISSIONS.READ)
  async rateSatisfaction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = submitSatisfactionRatingSchema.parse(body);
    return this.supportService.rateSatisfaction(
      req.user!.tenantId,
      id,
      validated,
      req.user!.userId,
    );
  }
}
