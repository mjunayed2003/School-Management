import { IsInt, IsNotEmpty, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class GenerateTimetableDto {
  @IsUUID()
  @IsNotEmpty()
  timetableId!: string;

  @IsInt()
  @Min(1000)
  @Max(30000)
  @IsOptional()
  timeoutMs?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  teacherMaxPeriodsPerDayWeight?: number;

  @IsInt()
  @Min(1)
  @Max(10)
  @IsOptional()
  maxPeriodsPerDayThreshold?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  noGapsWeight?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  labInLabRoomWeight?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  consecutiveForPracticalsWeight?: number;

  @IsInt()
  @Min(0)
  @Max(100)
  @IsOptional()
  spreadAcrossDaysWeight?: number;
}
