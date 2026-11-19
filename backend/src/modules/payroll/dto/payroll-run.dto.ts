import { IsEnum, IsInt, IsNotEmpty, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class DraftPayrollRunDto {
  @IsInt()
  @Min(2020)
  @Max(2100)
  year!: number;

  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  title!: string;
}

export class AddAdjustmentEntryDto {
  @IsUUID('4')
  @IsNotEmpty()
  teacherId!: string;

  @IsInt()
  adjustmentAmountMinorUnits!: number; // can be negative (deduction) or positive (addition)

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  adjustmentReason!: string;
}

export type PayrollExportFormat = 'BEFTN' | 'NPSB' | 'BKASH' | 'NAGAD' | 'ROCKET';

export class ExportPayrollDto {
  @IsEnum(['BEFTN', 'NPSB', 'BKASH', 'NAGAD', 'ROCKET'])
  @IsNotEmpty()
  format!: PayrollExportFormat;
}
