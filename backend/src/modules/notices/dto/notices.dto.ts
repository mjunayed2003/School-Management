import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateNoticeDto {
  @IsString()
  @IsNotEmpty()
  @MinLength(3)
  @MaxLength(200)
  title!: string;

  @IsString()
  @IsNotEmpty()
  body!: string;

  @IsBoolean()
  @IsOptional()
  isRichText?: boolean;

  @IsString()
  @IsIn(['ALL', 'ROLE', 'LEVEL', 'SECTION', 'INDIVIDUAL'])
  targetType!: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetRoles?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetLevelIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetSectionIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetUserIds?: string[];

  @IsBoolean()
  @IsOptional()
  isPinned?: boolean;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;

  @IsBoolean()
  @IsOptional()
  trackReadReceipts?: boolean;

  @IsDateString()
  @IsOptional()
  publishedAt?: string;

  @IsDateString()
  @IsOptional()
  expiresAt?: string;

  @IsBoolean()
  @IsOptional()
  sendSms?: boolean;

  @IsBoolean()
  @IsOptional()
  sendPush?: boolean;

  @IsString()
  @IsOptional()
  status?: string;

  @IsBoolean()
  @IsOptional()
  publishNow?: boolean;
}

export class UpdateNoticeDto {
  @IsString()
  @IsOptional()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @IsString()
  @IsOptional()
  body?: string;

  @IsBoolean()
  @IsOptional()
  isRichText?: boolean;

  @IsString()
  @IsIn(['ALL', 'ROLE', 'LEVEL', 'SECTION', 'INDIVIDUAL'])
  @IsOptional()
  targetType?: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetRoles?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetLevelIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetSectionIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetUserIds?: string[];

  @IsBoolean()
  @IsOptional()
  isPinned?: boolean;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;

  @IsBoolean()
  @IsOptional()
  trackReadReceipts?: boolean;

  @IsDateString()
  @IsOptional()
  publishedAt?: string;

  @IsDateString()
  @IsOptional()
  expiresAt?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  changeSummary?: string;
}

export class ApproveNoticeDto {
  @IsBoolean()
  approved!: boolean;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  rejectionReason?: string;
}

export class EstimateNoticeSmsCostDto {
  @IsString()
  @IsNotEmpty()
  text!: string;

  @IsString()
  @IsIn(['ALL', 'ROLE', 'LEVEL', 'SECTION', 'INDIVIDUAL'])
  targetType!: 'ALL' | 'ROLE' | 'LEVEL' | 'SECTION' | 'INDIVIDUAL';

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetRoles?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetLevelIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetSectionIds?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  targetUserIds?: string[];
}

export class UploadNoticeAttachmentDto {
  @IsString()
  @IsNotEmpty()
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  mimeType!: string;

  @IsString()
  @IsNotEmpty()
  base64Payload!: string;

  @IsInt()
  @IsOptional()
  fileSizeBytes?: number;
}

export class QueryNoticesDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  limit?: number;

  @IsString()
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  targetType?: string;

  @Type(() => Boolean)
  @IsBoolean()
  @IsOptional()
  isPinned?: boolean;

  @IsString()
  @IsOptional()
  search?: string;
}
