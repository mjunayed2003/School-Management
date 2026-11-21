import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { LmsLiveSessionStatus } from '@prisma/client';

export class CreateLiveSessionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  meetingUrl!: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  meetingPassword?: string;

  @IsDateString()
  @IsNotEmpty()
  scheduledStartTime!: string;

  @IsDateString()
  @IsNotEmpty()
  scheduledEndTime!: string;
}

export class UpdateLiveSessionDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  title?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  meetingUrl?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  meetingPassword?: string;

  @IsDateString()
  @IsOptional()
  scheduledStartTime?: string;

  @IsDateString()
  @IsOptional()
  scheduledEndTime?: string;

  @IsEnum(LmsLiveSessionStatus)
  @IsOptional()
  status?: LmsLiveSessionStatus;
}

export class RecordLiveSessionAttendanceDto {
  @IsUUID('4')
  @IsNotEmpty()
  studentId!: string;

  @IsOptional()
  durationMinutes?: number;
}
