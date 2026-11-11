import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { OperationsService } from './operations.service.js';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard.js';
import { RbacGuard } from '../common/guards/rbac.guard.js';
import { RequirePermission } from '../common/decorators/require-permission.decorator.js';
import { CurrentUser } from '../common/decorators/current-user.decorator.js';
import type {
  CreateStaffProfileDto,
  ApplyLeaveDto,
  ReviewLeaveDto,
  CreateSalaryStructureDto,
  GenerateMonthlyPayslipsDto,
  CreateVehicleDto,
  UpdateVehicleGpsDto,
  CreateTransportRouteDto,
  AllocateStudentTransportDto,
  CreateBookDto,
  IssueBookDto,
  RechargeCanteenWalletDto,
  CreateCanteenOrderDto,
} from './schemas/operations.schema.js';

@Controller('operations')
@UseGuards(JwtAuthGuard, RbacGuard)
export class OperationsController {
  constructor(private readonly operationsService: OperationsService) {}

  // 1. Staff Profiles
  @Post('staff/profiles')
  @RequirePermission('hr', 'create')
  async createStaffProfile(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateStaffProfileDto,
  ) {
    return this.operationsService.createStaffProfile(schoolId, dto);
  }

  @Get('staff/profiles')
  @RequirePermission('hr', 'view')
  async listStaffProfiles(@CurrentUser('schoolId') schoolId: string) {
    return this.operationsService.listStaffProfiles(schoolId);
  }

  // 2. Leave
  @Post('leaves/apply')
  @RequirePermission('hr', 'create')
  async applyLeave(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') staffId: string,
    @Body() dto: ApplyLeaveDto,
  ) {
    return this.operationsService.applyLeave(schoolId, staffId, dto);
  }

  @Get('leaves')
  @RequirePermission('hr', 'view')
  async listLeaves(
    @CurrentUser('schoolId') schoolId: string,
    @Query('status') status?: string,
  ) {
    return this.operationsService.listLeaveApplications(schoolId, status);
  }

  @Patch('leaves/:id/review')
  @RequirePermission('hr', 'edit')
  async reviewLeave(
    @CurrentUser('schoolId') schoolId: string,
    @CurrentUser('id') reviewerId: string,
    @Param('id') leaveId: string,
    @Body() dto: ReviewLeaveDto,
  ) {
    return this.operationsService.reviewLeave(schoolId, reviewerId, leaveId, dto);
  }

  // 3. Payroll & Payslips
  @Post('payroll/salary-structures')
  @RequirePermission('payroll', 'create')
  async createSalaryStructure(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateSalaryStructureDto,
  ) {
    return this.operationsService.createOrUpdateSalaryStructure(schoolId, dto);
  }

  @Post('payroll/payslips/generate')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('payroll', 'create')
  async generateMonthlyPayslips(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: GenerateMonthlyPayslipsDto,
  ) {
    return this.operationsService.generateMonthlyPayslips(schoolId, dto);
  }

  @Patch('payroll/payslips/:id/disburse')
  @RequirePermission('payroll', 'edit')
  async disburseSalary(
    @CurrentUser('schoolId') schoolId: string,
    @Param('id') payslipId: string,
    @Body('paymentMethod') paymentMethod?: string,
  ) {
    return this.operationsService.disburseSalary(schoolId, payslipId, paymentMethod);
  }

  // 4. Transport
  @Post('transport/vehicles')
  @RequirePermission('transport', 'create')
  async createVehicle(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.operationsService.createVehicle(schoolId, dto);
  }

  @Patch('transport/vehicles/gps')
  @RequirePermission('transport', 'edit')
  async updateVehicleGps(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: UpdateVehicleGpsDto,
  ) {
    return this.operationsService.updateVehicleGps(schoolId, dto);
  }

  @Post('transport/routes')
  @RequirePermission('transport', 'create')
  async createRoute(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateTransportRouteDto,
  ) {
    return this.operationsService.createRoute(schoolId, dto);
  }

  @Post('transport/allocations')
  @RequirePermission('transport', 'create')
  async allocateTransport(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: AllocateStudentTransportDto,
  ) {
    return this.operationsService.allocateStudentTransport(schoolId, dto);
  }

  // 5. Library
  @Post('library/books')
  @RequirePermission('library', 'create')
  async createBook(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateBookDto,
  ) {
    return this.operationsService.createBook(schoolId, dto);
  }

  @Post('library/issues')
  @RequirePermission('library', 'create')
  async issueBook(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: IssueBookDto,
  ) {
    return this.operationsService.issueBook(schoolId, dto);
  }

  @Patch('library/issues/:id/return')
  @RequirePermission('library', 'edit')
  async returnBook(
    @CurrentUser('schoolId') schoolId: string,
    @Param('id') issueId: string,
  ) {
    return this.operationsService.returnBook(schoolId, issueId);
  }

  // 6. Cashless Canteen POS
  @Post('canteen/wallets/recharge')
  @RequirePermission('canteen', 'create')
  async rechargeCanteenWallet(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: RechargeCanteenWalletDto,
  ) {
    return this.operationsService.rechargeCanteenWallet(schoolId, dto);
  }

  @Post('canteen/orders')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('canteen', 'create')
  async processCanteenOrder(
    @CurrentUser('schoolId') schoolId: string,
    @Body() dto: CreateCanteenOrderDto,
  ) {
    return this.operationsService.processCanteenOrder(schoolId, dto);
  }
}

