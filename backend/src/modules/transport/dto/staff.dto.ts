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
import { TransportStaffType } from '@prisma/client';

export class CreateTransportStaffDto {
  @IsEnum(TransportStaffType)
  @IsNotEmpty()
  type!: TransportStaffType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  phone!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  licenseNumber?: string;

  @IsDateString()
  @IsOptional()
  licenseExpiryDate?: string;

  @IsUUID()
  @IsOptional()
  userId?: string;

  // Sensitive Document Fields (encrypted at rest)
  @IsString()
  @IsOptional()
  @MaxLength(100)
  nidNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  drivingLicenseNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  policeVerificationRef?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  medicalCertificateRef?: string;
}

export class UpdateTransportStaffDto {
  @IsEnum(TransportStaffType)
  @IsOptional()
  type?: TransportStaffType;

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
  @MaxLength(30)
  phone?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  licenseNumber?: string;

  @IsDateString()
  @IsOptional()
  licenseExpiryDate?: string;

  @IsUUID()
  @IsOptional()
  userId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  nidNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  drivingLicenseNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  policeVerificationRef?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  medicalCertificateRef?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class ListTransportStaffQueryDto {
  @IsEnum(TransportStaffType)
  @IsOptional()
  type?: TransportStaffType;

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
