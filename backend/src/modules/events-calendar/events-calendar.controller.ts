import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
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
import { EventsPermissionGuard, RequireEventPermission } from './guards/events-permission.guard.js';
import { EventsCalendarService } from './services/events-calendar.service.js';
import { IcalFeedService } from './services/ical-feed.service.js';
import {
  CreateEventDto,
  QueryEventsDto,
  RespondEventRsvpDto,
  UpdateEventDto,
} from './dto/events.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('events')
export class EventsCalendarController {
  constructor(
    @Inject(EventsCalendarService)
    private readonly eventsService: EventsCalendarService,
    @Inject(IcalFeedService)
    private readonly icalFeedService: IcalFeedService,
  ) {}

  /**
   * Public RFC 5545 iCalendar feed for calendar subscription apps.
   * Authenticated via unguessable 64-character token.
   */
  @Get('ical/:token')
  @RateLimit({ max: 60, ttlMs: 60000 })
  async getIcalFeed(
    @Param('token') token: string,
    @Query('tenantId') tenantIdHint: string | undefined,
    @Headers('x-tenant-id') tenantHeader: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const hint = tenantIdHint || tenantHeader;
    const { tenantId, userId } = await this.icalFeedService.validateTokenAndTouch(token, hint);

    const allowedEvents = await this.eventsService.getEventsForUserIcal(tenantId, userId);

    const icsContent = this.icalFeedService.generateIcalString(allowedEvents);

    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="academic-calendar.ics"');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.status(HttpStatus.OK).send(icsContent);
  }

  /**
   * Generates or rotates an unguessable 64-character iCal feed token.
   */
  @Post('ical/token')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.read')
  async generateIcalToken(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.icalFeedService.generateFeedToken(principal.tenantId, principal);
  }

  /**
   * Revokes the current user's active iCal feed token.
   */
  @Delete('ical/token')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.read')
  async revokeIcalToken(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.icalFeedService.revokeFeedToken(principal.tenantId, principal);
  }

  /**
   * Creates a calendar event (holiday, exam, meeting, activity).
   */
  @Post()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.manage')
  async createEvent(@Body() dto: CreateEventDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.eventsService.createEvent(principal.tenantId, dto, principal);
  }

  /**
   * Updates an existing calendar event.
   */
  @Put(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.manage')
  async updateEvent(
    @Param('id') eventId: string,
    @Body() dto: UpdateEventDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.eventsService.updateEvent(principal.tenantId, eventId, dto, principal);
  }

  /**
   * Soft-deletes a calendar event.
   */
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.manage')
  async deleteEvent(@Param('id') eventId: string, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.eventsService.deleteEvent(principal.tenantId, eventId, principal);
  }

  /**
   * Lists events in date range respecting user's targeted audience.
   */
  @Get()
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.read')
  async listEvents(@Query() query: QueryEventsDto, @Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.eventsService.listEvents(principal.tenantId, query, principal);
  }

  /**
   * Gets a specific event by ID, enforcing audience check.
   */
  @Get(':id')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.read')
  async getEventById(
    @Param('id') eventId: string,
    @Query('includeHijri') includeHijri: string | undefined,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    const shouldIncludeHijri = includeHijri === 'true' || includeHijri === '1';
    return this.eventsService.getEventById(
      principal.tenantId,
      eventId,
      principal,
      shouldIncludeHijri,
    );
  }

  /**
   * Responds to an event RSVP (ATTENDING, DECLINED, MAYBE).
   */
  @Post(':id/rsvp')
  @UseGuards(JwtAuthGuard, TenantAuthGuard, EventsPermissionGuard)
  @RequireEventPermission('event.read')
  async respondRsvp(
    @Param('id') eventId: string,
    @Body() dto: RespondEventRsvpDto,
    @Req() req: RequestWithPrincipal,
  ) {
    const principal = req.user!;
    return this.eventsService.respondRsvp(principal.tenantId, eventId, dto, principal);
  }
}
