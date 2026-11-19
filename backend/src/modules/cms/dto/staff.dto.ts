import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { CmsContentStatus } from '../cms.types.js';

export class CreateStaffProfileDto {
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
  @MaxLength(120)
  designation!: string;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  designationBn?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  department?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  photoUrl?: string;

  @IsString()
  @IsOptional()
  bio?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean = false;

  @IsInt()
  @IsOptional()
  @Min(0)
  orderIndex?: number = 0;

  @IsEnum(CmsContentStatus)
  @IsOptional()
  status?: CmsContentStatus = CmsContentStatus.PUBLISHED;
}

export class UpdateStaffProfileDto {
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
  @MaxLength(120)
  designation?: string;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  designationBn?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  department?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  photoUrl?: string;

  @IsString()
  @IsOptional()
  bio?: string;

  @IsBoolean()
  @IsOptional()
  isPublic?: boolean;

  @IsInt()
  @IsOptional()
  @Min(0)
  orderIndex?: number;

  @IsEnum(CmsContentStatus)
  @IsOptional()
  status?: CmsContentStatus;
}
