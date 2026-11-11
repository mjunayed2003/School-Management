import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { FinanceService } from './finance.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type {
  CreateFeeHeadDto,
  CreateFeeStructureDto,
  CreateFeeWaiverDto,
  GenerateMonthlyInvoicesDto,
  ApplyLateFineDto,
  CollectFeePaymentDto,
  CreateAccountHeadDto,
  CreateAccountingVoucherDto,
} from './schemas/finance.schema.js';

@Controller('finance')
@UseGuards(JwtAuthGuard, RbacGuard)
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  // 1. Fee Heads
  @Post('fee-heads')
  @RequirePermission('finance', 'create')
  async createFeeHead(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateFeeHeadDto,
  ) {
    return this.financeService.createFeeHead(schoolId, dto);
  }

  @Get('fee-heads')
  @RequirePermission('finance', 'view')
  async listFeeHeads(@CurrentUser('schoolId') schoolId: string) {
    return this.financeService.listFeeHeads(schoolId);
  }

  // 2. Fee Structures
  @Post('fee-structures')
  @RequirePermission('finance', 'create')
  async createFeeStructure(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateFeeStructureDto,
  ) {
    return this.financeService.createFeeStructure(schoolId, dto);
  }

  @Get('fee-structures')
  @RequirePermission('finance', 'view')
  async listFeeStructures(
    @CurrentUser('schoolId') schoolId: string,
    @Query('classId') classId?: string,
  ) {
    return this.financeService.listFeeStructures(schoolId, classId);
  }

  // 3. Fee Waivers
  @Post('waivers')
  @RequirePermission('finance', 'create')
  async createFeeWaiver(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateFeeWaiverDto,
  ) {
    return this.financeService.createFeeWaiver(schoolId, dto);
  }

  @Get('waivers')
  @RequirePermission('finance', 'view')
  async listFeeWaivers(
    @CurrentUser('schoolId') schoolId: string,
    @Query('studentId') studentId?: string,
  ) {
    return this.financeService.listFeeWaivers(schoolId, studentId);
  }

  // 4. Invoices
  @Post('invoices/generate')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance', 'create')
  async generateMonthlyInvoices(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: GenerateMonthlyInvoicesDto,
  ) {
    return this.financeService.generateMonthlyInvoices(schoolId, dto);
  }

  @Post('invoices/late-fine')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance', 'edit')
  async applyLateFine(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: ApplyLateFineDto,
  ) {
    return this.financeService.applyLateFine(schoolId, dto);
  }

  @Get('invoices')
  @RequirePermission('finance', 'view')
  async listInvoices(
    @CurrentUser('schoolId') schoolId: string,
    @Query('studentId') studentId?: string,
  ) {
    return this.financeService.listInvoices(schoolId, studentId);
  }

  // 5. Payment Collection (Counter POS)
  @Post('payments/collect')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance', 'create')
  async collectPayment(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CollectFeePaymentDto,
  ) {
    return this.financeService.collectPayment(schoolId, userId, dto);
  }

  // 6. Account Heads
  @Post('account-heads')
  @RequirePermission('finance', 'create')
  async createAccountHead(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateAccountHeadDto,
  ) {
    return this.financeService.createAccountHead(schoolId, dto);
  }

  @Get('account-heads')
  @RequirePermission('finance', 'view')
  async listAccountHeads(@CurrentUser('schoolId') schoolId: string) {
    return this.financeService.listAccountHeads(schoolId);
  }

  // 7. Vouchers
  @Post('vouchers')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('finance', 'create')
  async createVoucher(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') userId: string,
    @Body() dto: CreateAccountingVoucherDto,
  ) {
    return this.financeService.createVoucher(schoolId, userId, dto);
  }

  // 8. Financial Reports
  @Get('reports/income-statement')
  @RequirePermission('finance', 'view')
  async getIncomeStatement(
    @CurrentUser('schoolId') schoolId: string,
    @Query('fromDate') fromDate: string,
    @Query('toDate') toDate: string,
  ) {
    return this.financeService.getIncomeStatement(schoolId, fromDate, toDate);
  }

  @Get('reports/balance-sheet')
  @RequirePermission('finance', 'view')
  async getBalanceSheet(@CurrentUser('schoolId') schoolId: string) {
    return this.financeService.getBalanceSheet(schoolId);
  }
}

