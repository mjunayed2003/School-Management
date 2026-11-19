import { IsEnum, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DeviceType } from '../devices.types.js';

export class RegisterDeviceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsEnum(DeviceType)
  @IsNotEmpty()
  deviceType!: DeviceType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  location!: string;

  @IsString()
  @IsOptional()
  @MaxLength(45)
  ipAddress?: string;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  macAddress?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  serialNumber?: string;
}

export class RotateDeviceSecretDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  reason?: string;
}

export class RevokeDeviceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}
