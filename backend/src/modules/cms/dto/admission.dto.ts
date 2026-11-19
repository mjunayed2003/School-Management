import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { CmsContentStatus } from '../cms.types.js';

export class UpdateAdmissionInfoDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  academicSession!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  headline!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  headlineBn?: string;

  @IsString()
  @IsNotEmpty()
  guidelines!: string;

  @IsString()
  @IsNotEmpty()
  eligibilityCriteria!: string;

  @IsArray()
  @IsOptional()
  importantDates?: Array<{
    event: string;
    date: string;
    note?: string;
  }>;

  @IsString()
  @IsOptional()
  feeStructureOverview?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  applyUrl?: string = '/admissions';

  @IsBoolean()
  @IsOptional()
  isAdmissionOpen?: boolean = true;

  @IsEnum(CmsContentStatus)
  @IsOptional()
  status?: CmsContentStatus = CmsContentStatus.PUBLISHED;
}
