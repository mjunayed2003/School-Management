import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';

export class CreateTeachingLoadDto {
  @IsUUID()
  @IsNotEmpty()
  academicYearId!: string;

  @IsUUID()
  @IsNotEmpty()
  levelId!: string;

  @IsUUID()
  @IsNotEmpty()
  sectionId!: string;

  @IsUUID()
  @IsNotEmpty()
  subjectId!: string;

  @IsString()
  @IsNotEmpty()
  subjectName!: string;

  @IsUUID()
  @IsNotEmpty()
  teacherId!: string;

  @IsInt()
  @Min(1)
  @Max(40)
  weeklyPeriodsRequired!: number;

  @IsInt()
  @Min(1)
  @Max(5)
  @IsOptional()
  consecutivePeriodsRequired?: number;

  @IsBoolean()
  @IsOptional()
  requiresLabRoom?: boolean;

  @IsUUID()
  @IsOptional()
  preferredRoomId?: string;
}
