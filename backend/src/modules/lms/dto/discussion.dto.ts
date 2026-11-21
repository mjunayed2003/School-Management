import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { LmsModerationStatus } from '@prisma/client';

export class CreateDiscussionQuestionDto {
  @IsUUID('4')
  @IsOptional()
  lessonId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsNotEmpty()
  content!: string;
}

export class CreateDiscussionReplyDto {
  @IsString()
  @IsNotEmpty()
  content!: string;
}

export class ReportDiscussionDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class ModerateDiscussionDto {
  @IsEnum(LmsModerationStatus)
  @IsOptional()
  status?: LmsModerationStatus;

  @IsBoolean()
  @IsOptional()
  isPinned?: boolean;

  @IsBoolean()
  @IsOptional()
  isClosed?: boolean;
}
