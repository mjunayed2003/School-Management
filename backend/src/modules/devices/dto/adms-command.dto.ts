import { Type } from 'class-transformer';
import {
  IsEnum,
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

export enum DeviceCommandStatusFilter {
  PENDING = 'PENDING',
  SENT = 'SENT',
  EXECUTED = 'EXECUTED',
  FAILED = 'FAILED',
  CANCELLED = 'CANCELLED',
}

export class EnqueueSyncUserCommandDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  @Matches(/^[A-Za-z0-9_-]{1,24}$/, {
    message: 'personId must contain only ASCII letters, digits, hyphens, or underscores (max 24)',
  })
  personId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  displayName!: string;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  @Matches(/^[0-9]{1,20}$/, {
    message: 'cardNumber must contain digits only (max 20)',
  })
  cardNumber?: string;

  @IsUUID('4')
  @IsOptional()
  deviceId?: string;
}

export class EnqueueDeleteUserCommandDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  @Matches(/^[A-Za-z0-9_-]{1,24}$/, {
    message: 'personId must contain only ASCII letters, digits, hyphens, or underscores (max 24)',
  })
  personId!: string;

  @IsUUID('4')
  @IsOptional()
  deviceId?: string;
}

export class ListDeviceCommandsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsUUID('4')
  deviceId?: string;

  @IsOptional()
  @IsEnum(DeviceCommandStatusFilter)
  status?: DeviceCommandStatusFilter;
}
