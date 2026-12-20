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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { DeviceEventDirection } from '../devices.types.js';

export class DeviceEventItemDto {
  @ValidateIf((o: DeviceEventItemDto) => !o.rawCardUid || o.personId !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  personId?: string;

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

  @ValidateIf((o: DeviceEventItemDto) => !o.personId || o.rawCardUid !== undefined)
  @IsString()
  @IsNotEmpty()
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
