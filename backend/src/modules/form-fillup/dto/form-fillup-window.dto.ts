import {
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class CreateFormFillupWindowDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  examType!: string;

  @IsUUID()
  @IsOptional()
  academicYearId?: string;

  @IsDateString()
  @IsNotEmpty()
  startDate!: string;

  @IsDateString()
  @IsNotEmpty()
  endDate!: string;

  @IsDateString()
  @IsOptional()
  lateFeeDeadline?: string;

  @IsNumber()
  @Min(0)
  regularFeePoisha!: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  lateFeePoisha?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  minAttendancePercentage?: number;

  @IsBoolean()
  @IsOptional()
  requireDuesCleared?: boolean;

  @IsBoolean()
  @IsOptional()
  requirePriorPassed?: boolean;

  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;
}

export class UpdateFormFillupWindowDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsDateString()
  @IsOptional()
  startDate?: string;

  @IsDateString()
  @IsOptional()
  endDate?: string;

  @IsDateString()
  @IsOptional()
  lateFeeDeadline?: string;

  @IsNumber()
  @Min(0)
  @IsOptional()
  regularFeePoisha?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  lateFeePoisha?: number;

  @IsNumber()
  @Min(0)
  @IsOptional()
  minAttendancePercentage?: number;

  @IsBoolean()
  @IsOptional()
  requireDuesCleared?: boolean;

  @IsBoolean()
  @IsOptional()
  requirePriorPassed?: boolean;

  @IsBoolean()
  @IsOptional()
  isPublished?: boolean;
}
