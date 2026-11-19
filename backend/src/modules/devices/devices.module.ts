import { Module } from '@nestjs/common';
import { CoreModule } from '../../core/core.module.js';
import { AttendanceModule } from '../attendance/attendance.module.js';
import { DevicesController } from './devices.controller.js';
import { DeviceRegistryService } from './services/device-registry.service.js';
import { DeviceCardService } from './services/device-card.service.js';
import { DevicePersonMappingService } from './services/device-person-mapping.service.js';
import { DeviceAnomalyService } from './services/device-anomaly.service.js';
import { DeviceIngestService } from './services/device-ingest.service.js';
import { DevicePermissionGuard } from './guards/device-permission.guard.js';
import { DeviceAuthGuard } from './guards/device-auth.guard.js';
import { DevicesPublicServiceImpl } from './devices.public-api.js';

@Module({
  imports: [CoreModule, AttendanceModule],
  controllers: [DevicesController],
  providers: [
    DeviceRegistryService,
    DeviceCardService,
    DevicePersonMappingService,
    DeviceAnomalyService,
    DeviceIngestService,
    DevicePermissionGuard,
    DeviceAuthGuard,
    DevicesPublicServiceImpl,
    {
      provide: 'DevicesPublicService',
      useClass: DevicesPublicServiceImpl,
    },
  ],
  exports: [
    DeviceRegistryService,
    DeviceCardService,
    DevicePersonMappingService,
    DeviceAnomalyService,
    DeviceIngestService,
    DevicesPublicServiceImpl,
    'DevicesPublicService',
  ],
})
export class DevicesModule {}
