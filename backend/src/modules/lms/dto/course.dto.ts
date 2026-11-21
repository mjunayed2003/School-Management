import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { LmsPublishStatus } from '@prisma/client';

export class CreateCourseDto {
  @IsUUID('4')
  @IsNotEmpty()
  academicYearId!: string;

  @IsUUID('4')
  @IsOptional()
  termId?: string;

  @IsUUID('4')
  @IsNotEmpty()
  levelId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  sectionId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  subjectId!: string;

  @IsUUID('4')
  @IsNotEmpty()
  teacherId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateCourseDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUUID('4')
  @IsOptional()
  teacherId?: string;

  @IsEnum(LmsPublishStatus)
  @IsOptional()
  status?: LmsPublishStatus;
}

export class CourseQueryDto {
  @IsUUID('4')
  @IsOptional()
  sectionId?: string;

  @IsUUID('4')
  @IsOptional()
  subjectId?: string;

  @IsUUID('4')
  @IsOptional()
  teacherId?: string;

  @IsEnum(LmsPublishStatus)
  @IsOptional()
  status?: LmsPublishStatus;

  @IsBoolean()
  @IsOptional()
  publishedOnly?: boolean;
}
