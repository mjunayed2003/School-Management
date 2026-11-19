import { IsEnum, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { DeviceTargetType } from '../devices.types.js';

export class CreatePersonMappingDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  personId!: string;

  @IsEnum(DeviceTargetType)
  @IsNotEmpty()
  targetType!: DeviceTargetType;

  @IsUUID('4')
  @IsOptional()
  studentId?: string;

  @IsUUID('4')
  @IsOptional()
  teacherId?: string;

  @IsUUID('4')
  @IsOptional()
  deviceId?: string;
}
