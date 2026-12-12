import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateRouteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  startLocation!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  endLocation!: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  monthlyFeeMinorUnits?: number;

  @IsUUID()
  @IsOptional()
  feePlanId?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateRouteDto {
  @IsString()
  @IsOptional()
  @MaxLength(150)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  startLocation?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  endLocation?: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  monthlyFeeMinorUnits?: number;

  @IsUUID()
  @IsOptional()
  feePlanId?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class CreateStopDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsInt()
  @Min(1)
  sequence!: number;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  pickupTime?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  dropTime?: string;

  @IsInt()
  @IsOptional()
  @Min(20)
  @Max(1000)
  geofenceRadiusMeters?: number;
}

export class UpdateStopDto {
  @IsString()
  @IsOptional()
  @MaxLength(150)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  sequence?: number;

  @IsNumber()
  @IsOptional()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsNumber()
  @IsOptional()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  pickupTime?: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  dropTime?: string;

  @IsInt()
  @IsOptional()
  @Min(20)
  @Max(1000)
  geofenceRadiusMeters?: number;
}

export class ListRoutesQueryDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  q?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  page?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(100)
  limit?: number;
}
