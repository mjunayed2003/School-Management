import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { EmployeeLoanType } from '../payroll.types.js';

export class CreateEmployeeLoanDto {
  @IsUUID('4')
  @IsNotEmpty()
  teacherId!: string;

  @IsEnum(EmployeeLoanType)
  @IsNotEmpty()
  loanType!: EmployeeLoanType;

  @IsInt()
  @Min(100) // Minimum 1 BDT (100 poisha)
  principalAmountMinorUnits!: number;

  @IsInt()
  @Min(1)
  @Max(120) // Up to 10 years
  totalInstallments!: number;

  @IsInt()
  @Min(100)
  monthlyInstallmentMinorUnits!: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  reason?: string;
}
