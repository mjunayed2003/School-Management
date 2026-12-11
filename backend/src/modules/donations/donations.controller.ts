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
  DonationPermissionGuard,
  RequireDonationPermission,
} from './guards/donations-permission.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import { DonationsFundService } from './services/donations-fund.service.js';
import { DonationsDonorService } from './services/donations-donor.service.js';
import { DonationsReceiptService } from './services/donations-receipt.service.js';
import { DonationsReportService } from './services/donations-report.service.js';
import {
  createDonationFundSchema,
  updateDonationFundSchema,
  fundQuerySchema,
} from './dto/fund.dto.js';
import { createDonorSchema, updateDonorSchema, donorQuerySchema } from './dto/donor.dto.js';
import { createDonationReceiptSchema, receiptQuerySchema } from './dto/receipt.dto.js';

interface RequestWithPrincipal {
  user?: AuthenticatedPrincipal;
}

@Controller(['donations', 'api/donations', 'api/v1/donations'])
@UseGuards(JwtAuthGuard, TenantAuthGuard, DonationPermissionGuard)
export class DonationsController {
  constructor(
    @Inject(DonationsFundService)
    private readonly fundService: DonationsFundService,
    @Inject(DonationsDonorService)
    private readonly donorService: DonationsDonorService,
    @Inject(DonationsReceiptService)
    private readonly receiptService: DonationsReceiptService,
    @Inject(DonationsReportService)
    private readonly reportService: DonationsReportService,
  ) {}

  // 1. Funds
  @Post('funds')
  @RequireDonationPermission('donation.manage')
  async createFund(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createDonationFundSchema.parse(body);
    return this.fundService.createFund(principal.tenantId, dto, principal);
  }

  @Get('funds')
  @RequireDonationPermission('donation.read')
  async listFunds(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = fundQuerySchema.parse(query);
    return this.fundService.listFunds(principal.tenantId, q);
  }

  @Get('funds/:id')
  @RequireDonationPermission('donation.read')
  async getFund(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.fundService.getFund(principal.tenantId, id);
  }

  @Put('funds/:id')
  @RequireDonationPermission('donation.manage')
  async updateFund(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateDonationFundSchema.parse(body);
    return this.fundService.updateFund(principal.tenantId, id, dto, principal);
  }

  // 2. Donors
  @Post('donors')
  @RequireDonationPermission('donation.manage')
  async createDonor(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createDonorSchema.parse(body);
    return this.donorService.createDonor(principal.tenantId, dto, principal);
  }

  @Get('donors')
  @RequireDonationPermission('donation.read')
  async listDonors(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = donorQuerySchema.parse(query);
    return this.donorService.listDonors(principal.tenantId, q, principal);
  }

  @Get('donors/:id')
  @RequireDonationPermission('donation.read')
  async getDonor(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.donorService.getDonor(principal.tenantId, id, principal);
  }

  @Put('donors/:id')
  @RequireDonationPermission('donation.manage')
  async updateDonor(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const principal = req.user!;
    const dto = updateDonorSchema.parse(body);
    return this.donorService.updateDonor(principal.tenantId, id, dto, principal);
  }

  // 3. Receipts
  @Post('receipts')
  @RequireDonationPermission('donation.manage')
  async createReceipt(@Req() req: RequestWithPrincipal, @Body() body: unknown) {
    const principal = req.user!;
    const dto = createDonationReceiptSchema.parse(body);
    return this.receiptService.createReceipt(principal.tenantId, dto, principal);
  }

  @Get('receipts')
  @RequireDonationPermission('donation.read')
  async listReceipts(@Req() req: RequestWithPrincipal, @Query() query: unknown) {
    const principal = req.user!;
    const q = receiptQuerySchema.parse(query);
    return this.receiptService.listReceipts(principal.tenantId, q);
  }

  @Get('receipts/:id')
  @RequireDonationPermission('donation.read')
  async getReceipt(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.receiptService.getReceipt(principal.tenantId, id);
  }

  // 4. Reports
  @Get('reports/fund-balances')
  @RequireDonationPermission('fund.report')
  async getFundBalances(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.reportService.getFundBalances(principal.tenantId);
  }

  @Get('reports/annual-audit')
  @RequireDonationPermission('fund.report')
  async getAnnualDonorReport(
    @Req() req: RequestWithPrincipal,
    @Query('fiscalYear') fiscalYear?: string,
  ) {
    const principal = req.user!;
    const year = fiscalYear ? parseInt(fiscalYear, 10) : new Date().getFullYear();
    return this.reportService.getAnnualDonorReport(principal.tenantId, year);
  }
}
