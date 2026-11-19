import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DeviceTargetType } from '../devices.types.js';

export class EnrollCardDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  rawCardUid!: string;

  @IsEnum(DeviceTargetType)
  @IsNotEmpty()
  targetType!: DeviceTargetType;

  @IsUUID()
  @IsOptional()
  studentId?: string;

  @IsUUID()
  @IsOptional()
  teacherId?: string;
}

export class DeactivateCardDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class ReportLostCardDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;

  @IsString()
  @IsOptional()
  @MaxLength(64)
  replacementRawCardUid?: string;
}
