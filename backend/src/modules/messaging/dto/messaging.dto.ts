import {
  IsArray,
  IsBoolean,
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
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type { ConversationType } from '../messaging.types.js';

export class UploadMessageAttachmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  mimeType!: string;

  @IsString()
  @IsNotEmpty()
  base64Payload!: string;

  @IsInt()
  @Min(1)
  @Max(10 * 1024 * 1024) // 10MB
  fileSizeBytes!: number;
}

export class CreateConversationDto {
  @IsUUID('4')
  @IsNotEmpty()
  recipientUserId!: string;

  @IsOptional()
  @IsUUID('4')
  studentId?: string;

  @IsOptional()
  @IsIn(['PARENT_TEACHER', 'PARENT_OFFICE', 'PARENT_PRINCIPAL', 'STUDENT_TEACHER'])
  conversationType?: ConversationType;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  subject?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  initialMessage?: string;
}

export class SendMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content!: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UploadMessageAttachmentDto)
  attachments?: UploadMessageAttachmentDto[];
}

export class ReportMessageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  details?: string;
}

export class ReviewReportDto {
  @IsIn(['REVIEWED', 'DISMISSED', 'ACTION_TAKEN'])
  status!: 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN';

  @IsOptional()
  @IsIn(['MESSAGE_DELETED', 'USER_WARNED', 'USER_BLOCKED', 'NONE'])
  actionTaken?: 'MESSAGE_DELETED' | 'USER_WARNED' | 'USER_BLOCKED' | 'NONE';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class BlockUserDto {
  @IsUUID('4')
  @IsNotEmpty()
  blockedUserId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}

export class UpdateMessagingConfigDto {
  @IsOptional()
  @IsBoolean()
  quietHoursEnabled?: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'quietHoursStartUtc must be in HH:MM format',
  })
  quietHoursStartUtc?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'quietHoursEndUtc must be in HH:MM format',
  })
  quietHoursEndUtc?: string;

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(1825) // Up to 5 years
  retentionDays?: number;

  @IsOptional()
  @IsBoolean()
  allowStudentMessaging?: boolean;

  @IsOptional()
  @IsBoolean()
  profanityFilterEnabled?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  customBlockedWords?: string[];
}

export class QueryConversationsDto {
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
  @IsString()
  search?: string;
}

export class QueryMessagesDto {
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
  limit?: number = 50;
}

export class QueryModerationQueueDto {
  @IsOptional()
  @IsIn(['PENDING', 'REVIEWED', 'DISMISSED', 'ACTION_TAKEN', 'ALL'])
  status?: 'PENDING' | 'REVIEWED' | 'DISMISSED' | 'ACTION_TAKEN' | 'ALL' = 'PENDING';

  @IsOptional()
  @IsString()
  @MaxLength(150)
  search?: string;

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
}
