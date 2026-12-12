import {
  IsBoolean,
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
import { TransportTripDirection } from '@prisma/client';

export class AssignStudentTransportDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsUUID()
  @IsNotEmpty()
  routeId!: string;

  @IsUUID()
  @IsNotEmpty()
  pickupStopId!: string;

  @IsUUID()
  @IsOptional()
  dropStopId?: string;

  @IsEnum(TransportTripDirection)
  @IsOptional()
  direction?: TransportTripDirection = TransportTripDirection.ROUND_TRIP;

  @IsInt()
  @IsOptional()
  @Min(0)
  monthlyFeeMinorUnits?: number;

  @IsDateString()
  @IsNotEmpty()
  effectiveFrom!: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;
}

export class UpdateStudentTransportDto {
  @IsUUID()
  @IsOptional()
  pickupStopId?: string;

  @IsUUID()
  @IsOptional()
  dropStopId?: string;

  @IsEnum(TransportTripDirection)
  @IsOptional()
  direction?: TransportTripDirection;

  @IsInt()
  @IsOptional()
  @Min(0)
  monthlyFeeMinorUnits?: number;

  @IsDateString()
  @IsOptional()
  effectiveFrom?: string;

  @IsDateString()
  @IsOptional()
  effectiveTo?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class ListStudentAssignmentsQueryDto {
  @IsUUID()
  @IsOptional()
  routeId?: string;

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
