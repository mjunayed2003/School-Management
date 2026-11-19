import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../core/database/database.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { SecurityModule } from '../../core/security/security.module.js';
import { I18nModule } from '../../core/i18n/i18n.module.js';
import { StudentsModule } from '../students/students.module.js';
import { GuardiansModule } from '../guardians/guardians.module.js';
import { EventsCalendarController } from './events-calendar.controller.js';
import { EventsCalendarService } from './services/events-calendar.service.js';
import { IcalFeedService } from './services/ical-feed.service.js';
import { EventsPermissionGuard } from './guards/events-permission.guard.js';
import { EventsCalendarPublicService } from './events-calendar.public-api.js';

@Module({
  imports: [
    DatabaseModule,
    AuditModule,
    SecurityModule,
    I18nModule,
    StudentsModule,
    GuardiansModule,
  ],
  controllers: [EventsCalendarController],
  providers: [
    EventsCalendarService,
    IcalFeedService,
    EventsPermissionGuard,
    EventsCalendarPublicService,
    {
      provide: 'EventsCalendarPublicService',
      useClass: EventsCalendarPublicService,
    },
  ],
  exports: [
    EventsCalendarService,
    IcalFeedService,
    EventsCalendarPublicService,
    'EventsCalendarPublicService',
  ],
})
export class EventsCalendarModule {}
