import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { VisitorIdType, VisitorStatus } from '../visitors.types.js';

export class PreRegisterVisitorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  visitorName!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^(?:\+88)?01[3-9]\d{8}$/, {
    message: 'Valid Bangladeshi phone number is required (e.g. 01711000000)',
  })
  phone!: string;

  @IsOptional()
  @IsIn(['NID', 'PASSPORT', 'DRIVING_LICENSE', 'BIRTH_REGISTRATION', 'OTHER'])
  idType?: VisitorIdType;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  idNumber?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  purpose!: string;

  @IsUUID('4')
  @IsNotEmpty()
  hostUserId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  hostDepartment?: string;

  @IsOptional()
  @IsDateString()
  scheduledArrival?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CheckInVisitorDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  badgeNumber?: string;

  @IsOptional()
  @IsString()
  photoBase64?: string;

  @IsOptional()
  @IsBoolean()
  hasPhotoConsent?: boolean = false;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CheckOutVisitorDto {
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class CreateBlacklistEntryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  visitorName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  idNumber?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class QueryVisitorsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number = 20;

  @IsOptional()
  @IsIn(['PRE_REGISTERED', 'CHECKED_IN', 'CHECKED_OUT', 'CANCELLED', 'DENIED'])
  status?: VisitorStatus;

  @IsOptional()
  @IsString()
  date?: string; // YYYY-MM-DD

  @IsOptional()
  @IsString()
  search?: string;
}
