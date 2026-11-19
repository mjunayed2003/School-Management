import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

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
