import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class SetTeacherAvailabilityDto {
  @IsUUID()
  @IsNotEmpty()
  teacherId!: string;

  @IsString()
  @IsNotEmpty()
  dayOfWeek!: string;

  @IsUUID()
  @IsOptional()
  periodId?: string;

  @IsBoolean()
  isAvailable!: boolean;

  @IsString()
  @IsOptional()
  reason?: string;
}
