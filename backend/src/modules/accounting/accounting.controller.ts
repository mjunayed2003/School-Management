import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import {
  AccountingPermissionGuard,
  RequireAccountingPermission,
} from './guards/accounting-permission.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { AccountingCoaService } from './services/accounting-coa.service.js';
import { AccountingVoucherService } from './services/accounting-voucher.service.js';
import { AccountingPeriodService } from './services/accounting-period.service.js';
import { AccountingBudgetService } from './services/accounting-budget.service.js';
import { AccountingReconciliationService } from './services/accounting-reconciliation.service.js';
import { AccountingReportsService } from './services/accounting-reports.service.js';
import { AccountingPostingService } from './services/accounting-posting.service.js';
import {
  createAccountChartSchema,
  updateAccountChartSchema,
  coaQuerySchema,
} from './dto/coa.dto.js';
import {
  createJournalVoucherSchema,
  reverseJournalVoucherSchema,
  journalVoucherQuerySchema,
} from './dto/journal.dto.js';
import {
  createFiscalYearPeriodsSchema,
  closeAccountingPeriodSchema,
  reopenAccountingPeriodSchema,
  rolloverFiscalYearSchema,
} from './dto/period.dto.js';
import {
  createDepartmentBudgetSchema,
  updateDepartmentBudgetSchema,
  budgetQuerySchema,
} from './dto/budget.dto.js';
import {
  importBankStatementSchema,
  reconcileBankLineSchema,
} from './dto/bank-reconciliation.dto.js';
import {
  trialBalanceQuerySchema,
  incomeStatementQuerySchema,
  balanceSheetQuerySchema,
  accountLedgerQuerySchema,
  cashBookQuerySchema,
} from './dto/reports.dto.js';
import { PostingReviewStatus } from '@prisma/client';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['accounting', 'api/accounting', 'api/v1/accounting'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, AccountingPermissionGuard)
export class AccountingController {
  constructor(
    @Inject(AccountingCoaService)
    private readonly coaService: AccountingCoaService,
    @Inject(AccountingVoucherService)
    private readonly voucherService: AccountingVoucherService,
    @Inject(AccountingPeriodService)
    private readonly periodService: AccountingPeriodService,
    @Inject(AccountingBudgetService)
    private readonly budgetService: AccountingBudgetService,
    @Inject(AccountingReconciliationService)
    private readonly reconciliationService: AccountingReconciliationService,
    @Inject(AccountingReportsService)
    private readonly reportsService: AccountingReportsService,
    @Inject(AccountingPostingService)
    private readonly postingService: AccountingPostingService,
  ) {}

  // 1. Chart of Accounts
  @Post('coa/seed')
  @RequireAccountingPermission('accounting.post')
  async seedCoa(
    @Req() req: RequestWithPrincipal,
    @Body('institutionType') institutionType?: string,
  ) {
    const principal = req.user!;
    return this.coaService.seedStandardCoa(
      principal.tenantId,
      institutionType || 'SCHOOL',
      principal,
    );
  }

  @Post('coa')
  @RequireAccountingPermission('accounting.post')
  async createAccount(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createAccountChartSchema.parse(body);
    return this.coaService.createAccount(principal.tenantId, dto, principal);
  }

  @Get('coa')
  @RequireAccountingPermission('accounting.read')
  async listAccounts(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = coaQuerySchema.parse(query);
    return this.coaService.listAccounts(principal.tenantId, q);
  }

  @Get('coa/:id')
  @RequireAccountingPermission('accounting.read')
  async getAccount(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.coaService.getAccountById(principal.tenantId, id);
  }

  @Put('coa/:id')
  @RequireAccountingPermission('accounting.post')
  async updateAccount(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateAccountChartSchema.parse(body);
    return this.coaService.updateAccount(principal.tenantId, id, dto, principal);
  }

  // 2. Journal Vouchers
  @Post('vouchers')
  @RequireAccountingPermission('accounting.post')
  async createVoucher(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createJournalVoucherSchema.parse(body);
    return this.voucherService.createVoucher(principal.tenantId, dto, principal);
  }

  @Get('vouchers')
  @RequireAccountingPermission('accounting.read')
  async listVouchers(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = journalVoucherQuerySchema.parse(query);
    return this.voucherService.listVouchers(principal.tenantId, q);
  }

  @Get('vouchers/:id')
  @RequireAccountingPermission('accounting.read')
  async getVoucher(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.voucherService.getVoucherById(principal.tenantId, id);
  }

  @Post('vouchers/:id/approve')
  @RequireAccountingPermission('accounting.approve')
  async approveVoucher(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.voucherService.approveVoucher(principal.tenantId, id, principal);
  }

  @Post('vouchers/:id/reverse')
  @RequireAccountingPermission('accounting.post')
  async reverseVoucher(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = reverseJournalVoucherSchema.parse(body);
    return this.voucherService.reverseVoucher(principal.tenantId, id, dto, principal);
  }

  // 3. Accounting Periods
  @Post('periods/fiscal-year')
  @RequireAccountingPermission('accounting.close')
  async createPeriods(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createFiscalYearPeriodsSchema.parse(body);
    return this.periodService.createFiscalYearPeriods(principal.tenantId, dto, principal);
  }

  @Get('periods')
  @RequireAccountingPermission('accounting.read')
  async listPeriods(@Req() req: RequestWithPrincipal, @Query('fiscalYear') fiscalYear?: string) {
    const principal = req.user!;
    const year = fiscalYear ? parseInt(fiscalYear, 10) : undefined;
    return this.periodService.listPeriods(principal.tenantId, year);
  }

  @Post('periods/close')
  @RequireAccountingPermission('accounting.close')
  async closePeriod(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = closeAccountingPeriodSchema.parse(body);
    return this.periodService.closePeriod(principal.tenantId, dto, principal);
  }

  @Post('periods/reopen')
  @RequireAccountingPermission('accounting.reopen')
  async reopenPeriod(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = reopenAccountingPeriodSchema.parse(body);
    return this.periodService.reopenPeriod(principal.tenantId, dto, principal);
  }

  @Post('periods/rollover')
  @RequireAccountingPermission('accounting.close')
  async rolloverFiscalYear(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = rolloverFiscalYearSchema.parse(body);
    return this.periodService.rolloverFiscalYear(principal.tenantId, dto, principal);
  }

  // 4. Budgets
  @Post('budgets')
  @RequireAccountingPermission('budget.manage')
  async createBudget(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createDepartmentBudgetSchema.parse(body);
    return this.budgetService.createBudget(principal.tenantId, dto, principal);
  }

  @Get('budgets')
  @RequireAccountingPermission('budget.manage')
  async listBudgets(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = budgetQuerySchema.parse(query);
    return this.budgetService.listBudgets(principal.tenantId, q);
  }

  @Put('budgets/:id')
  @RequireAccountingPermission('budget.manage')
  async updateBudget(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateDepartmentBudgetSchema.parse(body);
    return this.budgetService.updateBudget(principal.tenantId, id, dto, principal);
  }

  // 5. Bank Reconciliation
  @Get('bank-statements')
  @RequireAccountingPermission('bank.reconcile')
  async listBankStatements(
    @Req() req: RequestWithPrincipal,
    @Query('accountId') accountId?: string,
  ) {
    const principal = req.user!;
    return this.reconciliationService.listStatements(principal.tenantId, accountId);
  }

  @Post('bank-statements/import')
  @RequireAccountingPermission('bank.reconcile')
  async importBankStatement(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = importBankStatementSchema.parse(body);
    return this.reconciliationService.importStatement(principal.tenantId, dto, principal);
  }

  @Get('bank-statements/:id')
  @RequireAccountingPermission('bank.reconcile')
  async getBankStatement(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.reconciliationService.getStatementDetails(principal.tenantId, id);
  }

  @Post('bank-statements/reconcile')
  @RequireAccountingPermission('bank.reconcile')
  async reconcileBankLine(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = reconcileBankLineSchema.parse(body);
    return this.reconciliationService.reconcileLine(principal.tenantId, dto, principal);
  }

  // 6. Reports
  @Get('reports/trial-balance')
  @RequireAccountingPermission('accounting.read')
  async getTrialBalance(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = trialBalanceQuerySchema.parse(query);
    return this.reportsService.getTrialBalance(principal.tenantId, q);
  }

  @Get('reports/income-statement')
  @RequireAccountingPermission('accounting.read')
  async getIncomeStatement(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = incomeStatementQuerySchema.parse(query);
    return this.reportsService.getIncomeStatement(principal.tenantId, q);
  }

  @Get('reports/balance-sheet')
  @RequireAccountingPermission('accounting.read')
  async getBalanceSheet(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = balanceSheetQuerySchema.parse(query);
    return this.reportsService.getBalanceSheet(principal.tenantId, q);
  }

  @Get('reports/account-ledger')
  @RequireAccountingPermission('accounting.read')
  async getAccountLedger(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = accountLedgerQuerySchema.parse(query);
    return this.reportsService.getAccountLedger(principal.tenantId, q);
  }

  @Get('reports/cash-book')
  @RequireAccountingPermission('accounting.read')
  async getCashBook(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = cashBookQuerySchema.parse(query);
    return this.reportsService.getCashBook(principal.tenantId, q);
  }

  // 7. Posting Review Queue
  @Get('postings/failures')
  @RequireAccountingPermission('accounting.read')
  async listFailedPostings(
    @Req() req: RequestWithPrincipal,
    @Query('status') status?: PostingReviewStatus,
  ) {
    const principal = req.user!;
    return this.postingService.listFailedPostings(principal.tenantId, status);
  }

  @Post('postings/failures/:id/resolve')
  @RequireAccountingPermission('accounting.post')
  async resolveFailedPosting(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body('action') action: 'RETRY' | 'DISMISS',
  ) {
    const principal = req.user!;
    return this.postingService.resolvePostingFailure(principal.tenantId, id, action, principal);
  }
}
