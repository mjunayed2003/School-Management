import { IsBoolean, IsDateString, IsNotEmpty, IsOptional, IsString, IsUUID } from 'class-validator';

export class CreateTimetableDto {
  @IsUUID()
  @IsNotEmpty()
  academicYearId!: string;

  @IsUUID()
  @IsNotEmpty()
  shiftId!: string;

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsDateString()
  @IsNotEmpty()
  effectiveFrom!: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;
}

export class AddTimetableSlotDto {
  @IsString()
  @IsNotEmpty()
  dayOfWeek!: string;

  @IsUUID()
  @IsNotEmpty()
  periodId!: string;

  @IsUUID()
  @IsNotEmpty()
  sectionId!: string;

  @IsUUID()
  @IsNotEmpty()
  teacherId!: string;

  @IsUUID()
  @IsNotEmpty()
  roomId!: string;

  @IsUUID()
  @IsNotEmpty()
  subjectId!: string;

  @IsString()
  @IsNotEmpty()
  subjectName!: string;

  @IsBoolean()
  @IsOptional()
  isLab?: boolean;

  @IsString()
  @IsOptional()
  slotGroup?: string;
}

export class UpdateTimetableSlotDto {
  @IsUUID()
  @IsOptional()
  teacherId?: string;

  @IsUUID()
  @IsOptional()
  roomId?: string;

  @IsUUID()
  @IsOptional()
  subjectId?: string;

  @IsString()
  @IsOptional()
  subjectName?: string;

  @IsBoolean()
  @IsOptional()
  isLab?: boolean;
}

export class PublishTimetableDto {
  @IsString()
  @IsOptional()
  changeSummary?: string;
}
