import { Module } from '@nestjs/common';
import { AttendanceController } from './attendance.controller.js';
import { BiometricController } from './biometric.controller.js';
import { AttendanceService } from './attendance.service.js';

@Module({
  controllers: [AttendanceController, BiometricController],
  providers: [AttendanceService],
  exports: [AttendanceService],
})
export class AttendanceModule {}

