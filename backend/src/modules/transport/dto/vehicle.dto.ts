import {
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TransportVehicleType, TransportVehicleStatus } from '@prisma/client';

export class CreateVehicleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  registrationNumber!: string;

  @IsEnum(TransportVehicleType)
  @IsOptional()
  vehicleType?: TransportVehicleType = TransportVehicleType.BUS;

  @IsInt()
  @Min(1)
  capacity!: number;

  @IsDateString()
  @IsNotEmpty()
  fitnessExpiryDate!: string;

  @IsDateString()
  @IsNotEmpty()
  insuranceExpiryDate!: string;

  @IsDateString()
  @IsOptional()
  taxTokenExpiryDate?: string;

  @IsUUID()
  @IsOptional()
  assignedRouteId?: string;
}

export class UpdateVehicleDto {
  @IsEnum(TransportVehicleType)
  @IsOptional()
  vehicleType?: TransportVehicleType;

  @IsInt()
  @IsOptional()
  @Min(1)
  capacity?: number;

  @IsEnum(TransportVehicleStatus)
  @IsOptional()
  status?: TransportVehicleStatus;

  @IsDateString()
  @IsOptional()
  fitnessExpiryDate?: string;

  @IsDateString()
  @IsOptional()
  insuranceExpiryDate?: string;

  @IsDateString()
  @IsOptional()
  taxTokenExpiryDate?: string;

  @IsUUID()
  @IsOptional()
  assignedRouteId?: string;
}

export class ListVehiclesQueryDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  q?: string;

  @IsEnum(TransportVehicleStatus)
  @IsOptional()
  status?: TransportVehicleStatus;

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
