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
import {
  TransportTripStatus,
  TransportTripType,
  TransportAttendanceEvent,
  TransportScanMethod,
} from '@prisma/client';

export class CreateTripDto {
  @IsUUID()
  @IsNotEmpty()
  routeId!: string;

  @IsUUID()
  @IsNotEmpty()
  vehicleId!: string;

  @IsUUID()
  @IsNotEmpty()
  driverId!: string;

  @IsUUID()
  @IsOptional()
  helperId?: string;

  @IsEnum(TransportTripType)
  @IsNotEmpty()
  tripType!: TransportTripType;

  @IsDateString()
  @IsNotEmpty()
  tripDate!: string;
}

export class RecordAttendanceDto {
  @IsUUID()
  @IsNotEmpty()
  tripId!: string;

  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsUUID()
  @IsNotEmpty()
  stopId!: string;

  @IsEnum(TransportAttendanceEvent)
  @IsNotEmpty()
  eventType!: TransportAttendanceEvent;

  @IsEnum(TransportScanMethod)
  @IsOptional()
  scanMethod?: TransportScanMethod = TransportScanMethod.MANUAL;
}

export class ListTripsQueryDto {
  @IsUUID()
  @IsOptional()
  routeId?: string;

  @IsEnum(TransportTripStatus)
  @IsOptional()
  status?: TransportTripStatus;

  @IsDateString()
  @IsOptional()
  date?: string;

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
