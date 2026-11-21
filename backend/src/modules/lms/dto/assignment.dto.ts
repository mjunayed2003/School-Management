import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { LmsPublishStatus } from '@prisma/client';

export interface RubricCriterionInput {
  id: string;
  title: string;
  description?: string;
  maxPoints: number;
}

export class CreateAssignmentDto {
  @IsUUID('4')
  @IsOptional()
  lessonId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

  @IsString()
  @IsOptional()
  instructions?: string;

  @IsInt()
  @Min(1)
  totalPoints!: number;

  @IsDateString()
  @IsNotEmpty()
  dueDate!: string;

  @IsBoolean()
  @IsOptional()
  allowLateSubmissions?: boolean;

  @IsArray()
  @IsOptional()
  rubricCriteria?: RubricCriterionInput[];

  @IsString()
  @IsOptional()
  attachmentStorageKey?: string;

  @IsString()
  @IsOptional()
  attachmentFileName?: string;

  @IsString()
  @IsOptional()
  attachmentMimeType?: string;
}

export class UpdateAssignmentDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  instructions?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  totalPoints?: number;

  @IsDateString()
  @IsOptional()
  dueDate?: string;

  @IsBoolean()
  @IsOptional()
  allowLateSubmissions?: boolean;

  @IsArray()
  @IsOptional()
  rubricCriteria?: RubricCriterionInput[];

  @IsEnum(LmsPublishStatus)
  @IsOptional()
  status?: LmsPublishStatus;
}

export class SubmitAssignmentDto {
  @IsString()
  @IsOptional()
  submissionText?: string;

  @IsArray()
  @IsOptional()
  attachmentKeys?: string[];
}

export class GradeSubmissionDto {
  @IsInt()
  @Min(0)
  gradePoints!: number;

  @IsOptional()
  rubricScores?: Record<string, number>;

  @IsString()
  @IsOptional()
  feedback?: string;
}
