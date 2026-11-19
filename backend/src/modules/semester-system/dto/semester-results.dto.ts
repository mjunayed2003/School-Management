import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CourseMarkEntryDto {
  @IsUUID()
  @IsNotEmpty()
  curriculumCourseId!: string;

  @IsNumber()
  continuousMarks!: number;

  @IsNumber()
  theoryFinalMarks!: number;

  @IsNumber()
  @IsOptional()
  practicalMarks?: number = 0;
}

export class StudentResultInputDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseMarkEntryDto)
  courseMarks!: CourseMarkEntryDto[];
}

export class ComputeSemesterResultsDto {
  @IsUUID()
  @IsNotEmpty()
  curriculumId!: string;

  @IsString()
  @IsNotEmpty()
  termCode!: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StudentResultInputDto)
  results!: StudentResultInputDto[];
}

export class PublishSemesterResultsDto {
  @IsString()
  @IsNotEmpty()
  termCode!: string;
}

export class RequestResultAmendmentDto {
  @IsUUID()
  @IsNotEmpty()
  courseGradeId!: string;

  @IsString()
  @IsNotEmpty()
  reason!: string;

  @IsNumber()
  newGradePoint!: number;
}

export class ApproveResultAmendmentDto {
  @IsUUID()
  @IsNotEmpty()
  amendmentId!: string;

  @IsString()
  @IsNotEmpty()
  action!: 'APPROVE' | 'REJECT';
}
