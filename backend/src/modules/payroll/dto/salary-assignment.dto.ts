import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PayrollPaymentMethod } from '../payroll.types.js';

export class CustomAllowanceDeductionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsInt()
  @Min(0)
  amountMinorUnits!: number;
}

export class AssignSalaryDto {
  @IsUUID('4')
  @IsNotEmpty()
  teacherId!: string;

  @IsUUID('4')
  @IsOptional()
  salaryStructureId?: string;

  @IsDateString()
  @IsNotEmpty()
  effectiveFrom!: string;

  @IsInt()
  @Min(0)
  baseSalaryMinorUnits!: number;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CustomAllowanceDeductionDto)
  allowances?: CustomAllowanceDeductionDto[];

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => CustomAllowanceDeductionDto)
  deductions?: CustomAllowanceDeductionDto[];

  @IsEnum(PayrollPaymentMethod)
  @IsNotEmpty()
  paymentMethod!: PayrollPaymentMethod;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  bankAccountName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(60)
  bankAccountNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  bankName?: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  routingNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  mobileWalletNumber?: string;
}
