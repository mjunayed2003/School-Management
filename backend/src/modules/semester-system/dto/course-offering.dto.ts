import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class CreateCourseOfferingDto {
  @IsUUID()
  @IsNotEmpty()
  academicYearId!: string;

  @IsString()
  @IsNotEmpty()
  termCode!: string;

  @IsUUID()
  @IsNotEmpty()
  curriculumCourseId!: string;

  @IsString()
  @IsOptional()
  sectionName?: string = 'A';

  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @IsInt()
  @Min(1)
  @Max(500)
  @IsOptional()
  capacity?: number = 40;
}

export class UpdateCourseOfferingDto {
  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @IsInt()
  @Min(1)
  @Max(500)
  @IsOptional()
  capacity?: number;

  @IsString()
  @IsOptional()
  status?: string;
}

export class QueryCourseOfferingsDto {
  @IsString()
  @IsOptional()
  termCode?: string;

  @IsUUID()
  @IsOptional()
  curriculumCourseId?: string;

  @IsUUID()
  @IsOptional()
  academicYearId?: string;
}
