import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DeviceEventDirection } from '../devices.types.js';

export class DeviceEventItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  personId!: string;

  @IsDateString()
  @IsNotEmpty()
  time!: string;

  @IsEnum(DeviceEventDirection)
  @IsNotEmpty()
  direction!: DeviceEventDirection;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  verifyMode?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  rawCardUid?: string;
}

export class IngestDeviceEventsBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => DeviceEventItemDto)
  events!: DeviceEventItemDto[];
}
