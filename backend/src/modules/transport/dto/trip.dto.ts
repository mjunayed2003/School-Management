import { IsDateString, IsEnum, IsNotEmpty, IsOptional, IsUUID } from 'class-validator';
import { TransportTripType, TransportAttendanceEvent, TransportScanMethod } from '@prisma/client';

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
