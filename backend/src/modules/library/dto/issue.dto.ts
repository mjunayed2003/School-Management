import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { LibraryIssueStatus } from '../library.types.js';

export class IssueBookDto {
  @IsUUID('4')
  @IsNotEmpty()
  copyId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  memberId!: string;
}

export class ReturnBookDto {
  @IsUUID('4')
  @IsNotEmpty()
  issueId!: string;

  @IsBoolean()
  @IsOptional()
  isDamaged?: boolean;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  damageNotes?: string;
}

export class RenewBookDto {
  @IsUUID('4')
  @IsNotEmpty()
  issueId!: string;
}

export class ReportLostBookDto {
  @IsUUID('4')
  @IsNotEmpty()
  issueId!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remarks?: string;
}

export class ConfigureFineRuleDto {
  @IsInt()
  @Min(0)
  dailyFineMinorUnits!: number;

  @IsInt()
  @Min(0)
  gracePeriodDays!: number;

  @IsInt()
  @Min(0)
  lostProcessingFeeMinorUnits!: number;
}

export class SettleLibraryFineDto {
  @IsUUID('4')
  @IsNotEmpty()
  issueId!: string;

  @IsIn(['PAY', 'WAIVE'])
  @IsNotEmpty()
  action!: 'PAY' | 'WAIVE';

  @IsString()
  @IsOptional()
  @MaxLength(255)
  remarks?: string;
}

export class ListIssuesQueryDto {
  @IsUUID('4')
  @IsOptional()
  memberId?: string;

  @IsEnum(LibraryIssueStatus)
  @IsOptional()
  status?: LibraryIssueStatus;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  q?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  page?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(100)
  limit?: number;
}
