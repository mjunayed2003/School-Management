import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AuditModule } from '../../core/audit/audit.module.js';
import { NotificationsModule } from '../notifications/notifications.module.js';
import { TransportController } from './transport.controller.js';
import { TransportFleetService } from './services/transport-fleet.service.js';
import { TransportTripService } from './services/transport-trip.service.js';
import { TransportTrackerService } from './services/transport-tracker.service.js';
import { TransportLiveTrackingService } from './services/transport-live-tracking.service.js';
import { TransportRetentionService } from './services/transport-retention.service.js';
import { TransportPublicServiceImpl } from './transport.public-api.js';
import { TransportPermissionGuard } from './guards/transport-permission.guard.js';
import { TransportTrackerAuthGuard } from './guards/transport-tracker-auth.guard.js';

@Module({
  imports: [CoreModule, AuditModule, NotificationsModule],
  controllers: [TransportController],
  providers: [
    TransportFleetService,
    TransportTripService,
    TransportTrackerService,
    TransportLiveTrackingService,
    TransportRetentionService,
    TransportPermissionGuard,
    TransportTrackerAuthGuard,
    {
      provide: 'TransportPublicService',
      useClass: TransportPublicServiceImpl,
    },
    TransportPublicServiceImpl,
  ],
  exports: [
    TransportFleetService,
    TransportTripService,
    TransportTrackerService,
    TransportLiveTrackingService,
    TransportRetentionService,
    'TransportPublicService',
    TransportPublicServiceImpl,
  ],
})
export class TransportModule {}
