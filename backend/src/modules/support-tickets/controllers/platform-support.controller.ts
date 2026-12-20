import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PlatformCorsGuard } from '../../platform/guards/platform-cors.guard.js';
import { SuperAdminGuard } from '../../platform/guards/super-admin.guard.js';
import { PlatformSupportGuard } from '../guards/platform-support.guard.js';
import { PlatformSupportService } from '../services/platform-support.service.js';
import { SupportSlaService } from '../services/support-sla.service.js';
import { CannedRepliesService } from '../services/canned-replies.service.js';
import { createTicketMessageSchema } from '../dto/ticket-message.dto.js';
import { updateTicketSchema } from '../dto/update-ticket.dto.js';
import { ticketImpersonateSchema } from '../dto/satisfaction-rating.dto.js';
import { createCannedReplySchema, updateCannedReplySchema } from '../dto/canned-reply.dto.js';
import type { RequestWithPrincipal } from '../support-tickets.types.js';
import type { TicketCategory, TicketPriority, TicketStatus } from '@prisma/client';

@Controller('platform/support')
@UseGuards(PlatformCorsGuard, SuperAdminGuard, PlatformSupportGuard)
export class PlatformSupportController {
  constructor(
    private readonly platformSupportService: PlatformSupportService,
    private readonly slaService: SupportSlaService,
    private readonly cannedRepliesService: CannedRepliesService,
  ) {}

  @Get('tickets')
  async listTickets(
    @Query('tenantId') tenantId?: string,
    @Query('status') status?: TicketStatus,
    @Query('priority') priority?: TicketPriority,
    @Query('category') category?: TicketCategory,
    @Query('assignedAgentId') assignedAgentId?: string,
    @Query('isBreached') isBreached?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.platformSupportService.listTicketQueue({
      tenantId,
      status,
      priority,
      category,
      assignedAgentId,
      isBreached: isBreached === 'true',
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get('tickets/:id')
  async getTicketDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.platformSupportService.getTicketDetails(id);
  }

  @Post('tickets/:id/messages')
  async postMessage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = createTicketMessageSchema.parse(body);
    return this.platformSupportService.postMessage(
      id,
      validated,
      req.user?.userId ?? 'support-agent',
    );
  }

  @Patch('tickets/:id')
  async updateTicket(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = updateTicketSchema.parse(body);
    return this.platformSupportService.updateTicket(
      id,
      validated,
      req.user?.userId ?? 'support-agent',
    );
  }

  @Post('tickets/:id/impersonate')
  async startTicketImpersonation(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = ticketImpersonateSchema.parse(body);
    const ipAddress = req.ip || (req.headers['x-forwarded-for'] as string) || '127.0.0.1';
    return this.platformSupportService.startTicketImpersonation(
      id,
      validated,
      req.user?.userId ?? 'support-agent',
      ipAddress,
    );
  }

  @Post('sla/check-breaches')
  async checkSlaBreaches(@Req() req: RequestWithPrincipal) {
    return this.slaService.checkAndFlagSlaBreaches(
      new Date(),
      req.user?.userId ?? 'system-sla-worker',
    );
  }

  @Get('metrics')
  async getMetrics() {
    return this.platformSupportService.getSupportMetrics();
  }

  @Get('canned-replies')
  async listCannedReplies(@Query('category') category?: string) {
    return this.cannedRepliesService.listCannedReplies(category);
  }

  @Post('canned-replies')
  async createCannedReply(@Body() body: unknown, @Req() req: RequestWithPrincipal) {
    const validated = createCannedReplySchema.parse(body);
    return this.cannedRepliesService.createCannedReply(
      validated,
      req.user?.userId ?? 'support-manager',
    );
  }

  @Put('canned-replies/:id')
  async updateCannedReply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @Req() req: RequestWithPrincipal,
  ) {
    const validated = updateCannedReplySchema.parse(body);
    return this.cannedRepliesService.updateCannedReply(
      id,
      validated,
      req.user?.userId ?? 'support-manager',
    );
  }

  @Delete('canned-replies/:id')
  async deleteCannedReply(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RequestWithPrincipal,
  ) {
    return this.cannedRepliesService.deleteCannedReply(id, req.user?.userId ?? 'support-manager');
  }
}
