import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class RegisterTrackerDto {
  @IsUUID()
  @IsNotEmpty()
  vehicleId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  imei!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  deviceModel?: string;
}

export class GpsPointDto {
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsNumber()
  @Min(0)
  @Max(140) // School bus speed upper bound to reject impossible values
  speedKmh!: number;

  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(360)
  heading?: number;

  @IsDateString()
  @IsNotEmpty()
  recordedAt!: string;
}

export class GpsIngestBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => GpsPointDto)
  points!: GpsPointDto[];
}
