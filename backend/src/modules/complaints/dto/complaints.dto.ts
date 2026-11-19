import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  ComplaintType,
} from '../complaints.types.js';

export class UploadComplaintAttachmentDto {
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

export class CreateComplaintDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(4000)
  description!: string;

  @IsIn([
    'ACADEMIC',
    'FACILITY',
    'TRANSPORT',
    'DISCIPLINE',
    'FINANCIAL',
    'BULLYING',
    'HARASSMENT',
    'OTHER',
  ])
  category!: ComplaintCategory;

  @IsOptional()
  @IsIn(['COMPLAINT', 'SUGGESTION', 'INQUIRY'])
  type?: ComplaintType = 'COMPLAINT';

  @IsOptional()
  @IsIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
  priority?: ComplaintPriority = 'MEDIUM';

  @IsOptional()
  @IsBoolean()
  isAnonymous?: boolean = false;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  assignedRole?: string = 'PRINCIPAL';

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UploadComplaintAttachmentDto)
  attachments?: UploadComplaintAttachmentDto[];
}

export class UpdateComplaintStatusDto {
  @IsIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'])
  status!: ComplaintStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolutionSummary?: string;

  @IsOptional()
  @IsUUID('4')
  assignedUserId?: string;
}

export class AddComplaintNoteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  note!: string;

  @IsOptional()
  @IsBoolean()
  isInternal?: boolean = true;
}

export class QueryComplaintsDto {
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
  @IsIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'])
  status?: ComplaintStatus;

  @IsOptional()
  @IsIn([
    'ACADEMIC',
    'FACILITY',
    'TRANSPORT',
    'DISCIPLINE',
    'FINANCIAL',
    'BULLYING',
    'HARASSMENT',
    'OTHER',
  ])
  category?: ComplaintCategory;

  @IsOptional()
  @IsIn(['COMPLAINT', 'SUGGESTION', 'INQUIRY'])
  type?: ComplaintType;

  @IsOptional()
  @IsString()
  assignedRole?: string;

  @IsOptional()
  @IsUUID('4')
  assignedUserId?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
