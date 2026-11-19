import { IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class SuggestSubstitutesDto {
  @IsDateString()
  @IsNotEmpty()
  date!: string;

  @IsUUID()
  @IsNotEmpty()
  periodId!: string;

  @IsUUID()
  @IsOptional()
  subjectId?: string;
}

export class AssignSubstituteDto {
  @IsUUID()
  @IsNotEmpty()
  timetableSlotId!: string;

  @IsDateString()
  @IsNotEmpty()
  date!: string;

  @IsUUID()
  @IsNotEmpty()
  substituteTeacherId!: string;

  @IsString()
  @IsNotEmpty()
  reason!: string;
}
