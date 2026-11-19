import { Injectable, Inject } from '@nestjs/common';
import { EventsCalendarService } from './services/events-calendar.service.js';
import type { CalendarEventDetail } from './events-calendar.types.js';

@Injectable()
export class EventsCalendarPublicService {
  constructor(
    @Inject(EventsCalendarService)
    private readonly eventsCalendarService: EventsCalendarService,
  ) {}

  /**
   * Retrieves holidays within a date range for attendance or schedule validation.
   */
  async getHolidaysInRange(
    tenantId: string,
    startDate: Date,
    endDate: Date,
  ): Promise<CalendarEventDetail[]> {
    const res = await this.eventsCalendarService.listEvents(
      tenantId,
      {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        eventType: 'HOLIDAY',
      },
      {
        userId: 'system',
        tenantId,
        role: 'SUPER_ADMIN',
      },
    );
    return res.data;
  }
}
