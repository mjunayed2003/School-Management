import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import type { SubjectRuleItem } from '../form-fillup.types.js';

export class CreateSubjectCombinationDto {
  @IsString()
  @IsNotEmpty()
  code!: string;

  @IsString()
  @IsNotEmpty()
  nameEn!: string;

  @IsString()
  @IsNotEmpty()
  nameBn!: string;

  @IsString()
  @IsNotEmpty()
  stream!: string;

  @IsUUID()
  @IsOptional()
  academicYearId?: string;

  @IsArray()
  compulsorySubjects!: SubjectRuleItem[];

  @IsArray()
  electiveSubjects!: SubjectRuleItem[];

  @IsArray()
  fourthSubjectOptions!: SubjectRuleItem[];

  @IsInt()
  @Min(0)
  minElectives!: number;

  @IsInt()
  @Min(1)
  maxElectives!: number;

  @IsBoolean()
  @IsOptional()
  requiresFourthSubject?: boolean;
}

export class UpdateSubjectCombinationDto {
  @IsString()
  @IsOptional()
  nameEn?: string;

  @IsString()
  @IsOptional()
  nameBn?: string;

  @IsArray()
  @IsOptional()
  compulsorySubjects?: SubjectRuleItem[];

  @IsArray()
  @IsOptional()
  electiveSubjects?: SubjectRuleItem[];

  @IsArray()
  @IsOptional()
  fourthSubjectOptions?: SubjectRuleItem[];

  @IsInt()
  @Min(0)
  @IsOptional()
  minElectives?: number;

  @IsInt()
  @Min(1)
  @IsOptional()
  maxElectives?: number;

  @IsBoolean()
  @IsOptional()
  requiresFourthSubject?: boolean;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
