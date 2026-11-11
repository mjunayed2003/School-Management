import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AttendanceService } from './attendance.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { SubscriptionFeatureGuard } from '../common/guards/subscription-feature.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { RequireFeature } from '../common/decorators/require-feature.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type {
  RegisterBiometricDeviceDto,
  BiometricPunchWebhookDto,
} from './schemas/attendance.schema.js';

@Controller('attendance/biometric')
export class BiometricController {
  constructor(private readonly attendanceService: AttendanceService) {}

  // 1. Device Registration (School Admin only, Gated by ATTENDANCE_BIOMETRIC)
  @Post('devices')
  @UseGuards(JwtAuthGuard, RbacGuard, SubscriptionFeatureGuard)
  @RequirePermission('attendance', 'create')
  @RequireFeature('ATTENDANCE_BIOMETRIC')
  async registerDevice(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: RegisterBiometricDeviceDto,
  ) {
    return this.attendanceService.registerDevice(schoolId, dto);
  }

  // 2. List Devices (School Admin only, Gated by ATTENDANCE_BIOMETRIC)
  @Get('devices')
  @UseGuards(JwtAuthGuard, RbacGuard, SubscriptionFeatureGuard)
  @RequirePermission('attendance', 'view')
  @RequireFeature('ATTENDANCE_BIOMETRIC')
  async listDevices(@CurrentUser('schoolId') schoolId: string) {
    return this.attendanceService.listDevices(schoolId);
  }

  // 3. Hardware Punch Webhook (Public, authenticated via device apiKey)
  @Post('push')
  @Public()
  @HttpCode(HttpStatus.OK)
  async pushBiometricPunches(@Body() dto: BiometricPunchWebhookDto) {
    return this.attendanceService.processBiometricWebhook(dto);
  }
}

