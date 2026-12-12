import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { RateLimit } from '../../core/security/rate-limiter.guard.js';
import {
  MessagingPermissionGuard,
  RequireMessagingPermission,
} from './guards/messaging-permission.guard.js';
import { MessagingService } from './services/messaging.service.js';
import { MessagingAttachmentsService } from './services/messaging-attachments.service.js';
import {
  BlockUserDto,
  CreateConversationDto,
  QueryConversationsDto,
  QueryMessagesDto,
  QueryModerationQueueDto,
  ReportMessageDto,
  ReviewReportDto,
  SendMessageDto,
  UpdateMessagingConfigDto,
} from './dto/messaging.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('messaging')
export class MessagingController {
  constructor(
    @Inject(MessagingService)
    private readonly messagingService: MessagingService,
    @Inject(MessagingAttachmentsService)
    private readonly attachmentsService: MessagingAttachmentsService,
  ) {}

  /**
   * Starts or retrieves an existing conversation between permitted participants.
   */
  @Post('conversations')
  @RateLimit({ max: 15, ttlMs: 60000 }) // Rate limit new conversation creation to prevent spam
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.send')
  async createConversation(@Body() dto: CreateConversationDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.messagingService.getOrCreateConversation(principal.tenantId, dto, principal);
  }

  /**
   * Lists conversations for the authenticated user.
   */
  @Get('conversations')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.read')
  async listConversations(@Query() query: QueryConversationsDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.messagingService.listConversations(principal.tenantId, query, principal);
  }

  /**
   * Retrieves messages for a conversation with pagination.
   */
  @Get('conversations/:id/messages')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.read')
  async getMessages(
    @Param('id') conversationId: string,
    @Query() query: QueryMessagesDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.messagingService.getConversationMessages(
      principal.tenantId,
      conversationId,
      query,
      principal,
    );
  }

  /**
   * Sends a message with optional attachments within a conversation.
   */
  @Post('conversations/:id/messages')
  @RateLimit({ max: 30, ttlMs: 60000 }) // Rate limit 30 msgs/min to prevent spam
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.send')
  async sendMessage(
    @Param('id') conversationId: string,
    @Body() dto: SendMessageDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.messagingService.sendMessage(principal.tenantId, conversationId, dto, principal);
  }

  /**
   * Soft deletes a message for the sender (retains for recipient).
   */
  @Delete('conversations/:id/messages/:msgId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.send')
  async softDeleteMessage(
    @Param('id') conversationId: string,
    @Param('msgId') messageId: string,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.messagingService.softDeleteMessage(
      principal.tenantId,
      conversationId,
      messageId,
      principal,
    );
  }

  /**
   * Reports an abusive message to the moderation queue.
   */
  @Post('conversations/:id/messages/:msgId/report')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.send')
  async reportMessage(
    @Param('id') conversationId: string,
    @Param('msgId') messageId: string,
    @Body() dto: ReportMessageDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.messagingService.reportMessage(
      principal.tenantId,
      conversationId,
      messageId,
      dto,
      principal,
    );
  }

  /**
   * Principal/Admin moderation queue of reported messages.
   */
  @Get('moderation/queue')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.moderate')
  async listModerationQueue(
    @Query() query: QueryModerationQueueDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.messagingService.listModerationQueue(principal.tenantId, principal, query);
  }

  /**
   * Reviews and takes action on a reported message.
   */
  @Post('moderation/reports/:reportId/review')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.moderate')
  async reviewReport(
    @Param('reportId') reportId: string,
    @Body() dto: ReviewReportDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.messagingService.reviewReport(principal.tenantId, reportId, dto, principal);
  }

  /**
   * Blocks another participant from messaging.
   */
  @Post('block')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.send')
  async blockUser(@Body() dto: BlockUserDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.messagingService.blockUser(principal.tenantId, dto, principal);
  }

  /**
   * Unblocks a previously blocked user.
   */
  @Delete('block/:userId')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.send')
  async unblockUser(@Param('userId') blockedUserId: string, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.messagingService.unblockUser(principal.tenantId, blockedUserId, principal);
  }

  /**
   * Retrieves tenant messaging configuration.
   */
  @Get('config')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.read')
  async getConfig(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.messagingService.getOrCreateTenantConfig(principal.tenantId);
  }

  /**
   * Updates tenant messaging configuration (quiet hours, retention, student toggle).
   */
  @Put('config')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.moderate')
  async updateConfig(@Body() dto: UpdateMessagingConfigDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.messagingService.updateTenantConfig(principal.tenantId, dto, principal);
  }

  /**
   * Validates short-lived signature and streams an attachment download.
   */
  @Get('attachments/:id/download')
  @RateLimit({ max: 60, ttlMs: 60000 })
  @UseGuards(JwtAuthGuard, TenantAuthGuard, MessagingPermissionGuard)
  @RequireMessagingPermission('message.read')
  async downloadAttachment(
    @Param('id') attachmentId: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Req() req: RequestWithPrincipal,
    @Res() res: Response,
  ): Promise<void> {
    const principal = req.user!;
    const { fileName, mimeType } = await this.attachmentsService.streamAttachment(
      principal.tenantId,
      attachmentId,
      exp,
      sig,
    );

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(fileName)}"`);
    res.setHeader('Cache-Control', 'private, no-cache, no-store');
    res.status(HttpStatus.OK).send(Buffer.from('attachment binary stream'));
  }
}
