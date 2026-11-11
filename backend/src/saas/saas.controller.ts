import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SaasService } from './saas.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { SuperAdminGuard } from './guards/super-admin.guard.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../common/guards/jwt-auth.guard.js';
import { createSchoolSchema } from './schemas/create-school.schema.js';
import type { CreateSchoolDto } from './schemas/create-school.schema.js';
import { updateSchoolSchema } from './schemas/update-school.schema.js';
import type { UpdateSchoolDto } from './schemas/update-school.schema.js';
import { updateSubscriptionSchema } from './schemas/update-subscription.schema.js';
import type { UpdateSubscriptionDto } from './schemas/update-subscription.schema.js';
import {
  createInvoiceSchema,
  payInvoiceSchema,
} from './schemas/create-invoice.schema.js';
import type {
  CreateInvoiceDto,
  PayInvoiceDto,
} from './schemas/create-invoice.schema.js';
import { rechargeSmsSchema } from './schemas/recharge-sms.schema.js';
import type { RechargeSmsDto } from './schemas/recharge-sms.schema.js';
import { updateSettingSchema } from './schemas/update-setting.schema.js';
import type { UpdateSettingDto } from './schemas/update-setting.schema.js';

@Controller('api/v1/saas')
@UseGuards(JwtAuthGuard, SuperAdminGuard)
export class SaasController {
  constructor(private readonly saasService: SaasService) {}

  // 1. Dashboard Stats
  @Get('dashboard/stats')
  async getDashboardStats() {
    return this.saasService.getDashboardStats();
  }

  // 2. Schools CRUD
  @Get('schools')
  async listSchools(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
  ) {
    const activeBool =
      isActive === undefined ? undefined : isActive === 'true';
    return this.saasService.listSchools({
      page,
      limit,
      search,
      isActive: activeBool,
    });
  }

  @Post('schools')
  async createSchool(
    @Body({ schema: createSchoolSchema }) dto: CreateSchoolDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.createSchool(dto, actorId, { ip });
  }

  @Get('schools/:id')
  async getSchoolDetails(@Param('id') id: string) {
    return this.saasService.getSchoolDetails(id);
  }

  @Patch('schools/:id')
  async updateSchool(
    @Param('id') id: string,
    @Body({ schema: updateSchoolSchema }) dto: UpdateSchoolDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.updateSchool(id, dto, actorId, { ip });
  }

  // 3. Impersonation Mode
  @Post('schools/:id/impersonate')
  @HttpCode(HttpStatus.OK)
  async impersonateSchool(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.saasService.impersonateSchool(id, user, { ip });
  }

  // 4. Subscription & Invoicing
  @Patch('schools/:id/subscription')
  async updateSubscription(
    @Param('id') id: string,
    @Body({ schema: updateSubscriptionSchema }) dto: UpdateSubscriptionDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.updateSubscription(id, dto, actorId, { ip });
  }

  @Post('schools/:id/invoices')
  async createInvoice(
    @Param('id') id: string,
    @Body({ schema: createInvoiceSchema }) dto: CreateInvoiceDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.createInvoice(id, dto, actorId, { ip });
  }

  @Get('invoices')
  async listInvoices(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('schoolId') schoolId?: string,
    @Query('status') status?: string,
  ) {
    return this.saasService.listInvoices({ page, limit, schoolId, status });
  }

  @Patch('invoices/:id/pay')
  async payInvoice(
    @Param('id') id: string,
    @Body({ schema: payInvoiceSchema }) dto: PayInvoiceDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.payInvoice(id, dto, actorId, { ip });
  }

  // 5. SMS Wallet Store
  @Post('schools/:id/sms-wallet/recharge')
  async rechargeSmsWallet(
    @Param('id') id: string,
    @Body({ schema: rechargeSmsSchema }) dto: RechargeSmsDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.rechargeSmsWallet(id, dto, actorId, { ip });
  }

  @Get('schools/:id/sms-wallet')
  async getSmsWallet(@Param('id') id: string) {
    return this.saasService.getSmsWallet(id);
  }

  // 6. Global Configurations
  @Get('settings')
  async getSettings(@Query('category') category?: string) {
    return this.saasService.getSystemSettings(category);
  }

  @Patch('settings/:key')
  async updateSetting(
    @Param('key') key: string,
    @Body({ schema: updateSettingSchema }) dto: UpdateSettingDto,
    @CurrentUser('userId') actorId: string,
    @Ip() ip: string,
  ) {
    return this.saasService.updateSystemSetting(key, dto, actorId, { ip });
  }

  // 7. Audit Logs
  @Get('audit-logs')
  async getAuditLogs(
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('schoolId') schoolId?: string,
    @Query('action') action?: string,
  ) {
    return this.saasService.getAuditLogs({ page, limit, schoolId, action });
  }
}

