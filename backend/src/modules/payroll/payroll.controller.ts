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
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { TenantAuthGuard } from '../../core/tenancy/tenant-auth.guard.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedPrincipal } from '../../core/tenancy/tenant-context.interface.js';
import {
  PayrollPermissionGuard,
  RequirePayrollPermission,
} from './guards/payroll-permission.guard.js';
import { SalaryStructureService } from './services/salary-structure.service.js';
import { EmployeeSalaryService } from './services/employee-salary.service.js';
import { EmployeeLoanService } from './services/employee-loan.service.js';
import { PayrollRunService } from './services/payroll-run.service.js';
import { PayslipService } from './services/payslip.service.js';
import { PayrollExportService } from './services/payroll-export.service.js';
import { CreateSalaryStructureDto, UpdateSalaryStructureDto } from './dto/salary-structure.dto.js';
import { AssignSalaryDto } from './dto/salary-assignment.dto.js';
import { CreateEmployeeLoanDto } from './dto/employee-loan.dto.js';
import {
  AddAdjustmentEntryDto,
  DraftPayrollRunDto,
  type PayrollExportFormat,
} from './dto/payroll-run.dto.js';

interface RequestWithPrincipal extends Request {
  user?: AuthenticatedPrincipal;
}

@Controller('payroll')
@UseGuards(JwtAuthGuard, TenantAuthGuard, PayrollPermissionGuard)
export class PayrollController {
  constructor(
    @Inject(SalaryStructureService)
    private readonly structureService: SalaryStructureService,
    @Inject(EmployeeSalaryService)
    private readonly salaryService: EmployeeSalaryService,
    @Inject(EmployeeLoanService)
    private readonly loanService: EmployeeLoanService,
    @Inject(PayrollRunService)
    private readonly runService: PayrollRunService,
    @Inject(PayslipService)
    private readonly payslipService: PayslipService,
    @Inject(PayrollExportService)
    private readonly exportService: PayrollExportService,
  ) {}

  // ==========================================================================
  // Salary Structures
  // ==========================================================================

  @Post('structures')
  @RequirePayrollPermission('payroll.prepare')
  async createStructure(@Req() req: RequestWithPrincipal, @Body() dto: CreateSalaryStructureDto) {
    const principal = req.user!;
    return this.structureService.createStructure(principal.tenantId, dto, principal);
  }

  @Put('structures/:id')
  @RequirePayrollPermission('payroll.prepare')
  async updateStructure(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: UpdateSalaryStructureDto,
  ) {
    const principal = req.user!;
    return this.structureService.updateStructure(principal.tenantId, id, dto, principal);
  }

  @Get('structures')
  @RequirePayrollPermission('payroll.read')
  async listStructures(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.structureService.listStructures(principal.tenantId);
  }

  @Get('structures/:id')
  @RequirePayrollPermission('payroll.read')
  async getStructure(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.structureService.getStructureById(principal.tenantId, id);
  }

  // ==========================================================================
  // Employee Salary Assignment (Restricted Class Data)
  // ==========================================================================

  @Post('assignments')
  @RequirePayrollPermission('payroll.prepare')
  async assignSalary(@Req() req: RequestWithPrincipal, @Body() dto: AssignSalaryDto) {
    const principal = req.user!;
    return this.salaryService.assignSalary(principal.tenantId, dto, principal);
  }

  @Get('assignments')
  @RequirePayrollPermission('payroll.read')
  async listAssignments(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.salaryService.listEmployeeSalaries(principal.tenantId, principal);
  }

  @Get('assignments/teacher/:teacherId')
  @RequirePayrollPermission('payslip.self')
  async getTeacherSalary(@Req() req: RequestWithPrincipal, @Param('teacherId') teacherId: string) {
    const principal = req.user!;
    const reqMeta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    return this.salaryService.getEmployeeSalary(principal.tenantId, teacherId, principal, reqMeta);
  }

  // ==========================================================================
  // Employee Loans & Advances
  // ==========================================================================

  @Post('loans')
  @RequirePayrollPermission('payroll.prepare')
  async createLoan(@Req() req: RequestWithPrincipal, @Body() dto: CreateEmployeeLoanDto) {
    const principal = req.user!;
    return this.loanService.createLoan(principal.tenantId, dto, principal);
  }

  @Get('loans/teacher/:teacherId')
  @RequirePayrollPermission('payslip.self')
  async listTeacherLoans(@Req() req: RequestWithPrincipal, @Param('teacherId') teacherId: string) {
    const principal = req.user!;
    const reqMeta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    return this.loanService.listTeacherLoans(principal.tenantId, teacherId, principal, reqMeta);
  }

  // ==========================================================================
  // Monthly Payroll Runs & Approval
  // ==========================================================================

  @Post('runs')
  @RequirePayrollPermission('payroll.prepare')
  async draftRun(@Req() req: RequestWithPrincipal, @Body() dto: DraftPayrollRunDto) {
    const principal = req.user!;
    return this.runService.draftRun(principal.tenantId, dto, principal);
  }

  @Post('runs/:id/calculate')
  @RequirePayrollPermission('payroll.prepare')
  async calculateRun(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.runService.calculateRun(principal.tenantId, id, principal);
  }

  @Post('runs/:id/adjust')
  @RequirePayrollPermission('payroll.prepare')
  async addAdjustment(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Body() dto: AddAdjustmentEntryDto,
  ) {
    const principal = req.user!;
    return this.runService.addAdjustmentEntry(principal.tenantId, id, dto, principal);
  }

  @Post('runs/:id/approve')
  @RequirePayrollPermission('payroll.approve')
  async approveRun(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.runService.approveRun(principal.tenantId, id, principal);
  }

  @Post('runs/:id/finalize')
  @RequirePayrollPermission('payroll.approve')
  async finalizeRun(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    return this.runService.finalizeRun(principal.tenantId, id, principal);
  }

  @Get('runs')
  @RequirePayrollPermission('payroll.read')
  async listRuns(@Req() req: RequestWithPrincipal) {
    const principal = req.user!;
    return this.runService.listRuns(principal.tenantId);
  }

  @Get('runs/:id')
  @RequirePayrollPermission('payroll.read')
  async getRunDetails(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    const reqMeta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    return this.runService.getRunDetails(principal.tenantId, id, principal, reqMeta);
  }

  @Get('runs/:id/export')
  @RequirePayrollPermission('payroll.export')
  async exportPayroll(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Query('format') format: PayrollExportFormat = 'BEFTN',
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const reqMeta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    const exported = await this.exportService.exportPayroll(
      principal.tenantId,
      id,
      format,
      principal,
      reqMeta,
    );

    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    return res.send(exported.content);
  }

  // ==========================================================================
  // Payslips (Employee Self-Service & View)
  // ==========================================================================

  @Get('payslips/:id')
  @RequirePayrollPermission('payslip.self')
  async getPayslip(@Req() req: RequestWithPrincipal, @Param('id') id: string) {
    const principal = req.user!;
    const reqMeta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    return this.payslipService.getPayslip(principal.tenantId, id, principal, reqMeta);
  }

  @Get('payslips/:id/pdf')
  @RequirePayrollPermission('payslip.self')
  async downloadPayslipPdf(
    @Req() req: RequestWithPrincipal,
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    const principal = req.user!;
    const reqMeta = { ip: req.ip, userAgent: req.headers['user-agent'] };
    const pdfBuffer = await this.payslipService.generatePayslipPdf(
      principal.tenantId,
      id,
      principal,
      reqMeta,
    );

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="payslip_${id}.pdf"`);
    return res.send(pdfBuffer);
  }
}
