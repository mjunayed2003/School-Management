import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import { CmsContentStatus } from '../cms.types.js';

export class CreatePageDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: 'Slug must be lowercase alphanumeric with hyphens (e.g. about-us)',
  })
  slug!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  titleBn?: string;

  @IsString()
  @IsNotEmpty()
  content!: string;

  @IsString()
  @IsOptional()
  excerpt?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  featuredImage?: string;

  @IsEnum(CmsContentStatus)
  @IsOptional()
  status?: CmsContentStatus = CmsContentStatus.DRAFT;

  @IsDateString()
  @IsOptional()
  scheduledAt?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  seoTitle?: string;

  @IsString()
  @IsOptional()
  seoDescription?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  seoKeywords?: string[] = [];

  @IsInt()
  @IsOptional()
  @Min(0)
  orderIndex?: number = 0;

  @IsBoolean()
  @IsOptional()
  isNavMenu?: boolean = true;
}

export class UpdatePageDto {
  @IsString()
  @IsOptional()
  @MaxLength(255)
  title?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  titleBn?: string;

  @IsString()
  @IsOptional()
  content?: string;

  @IsString()
  @IsOptional()
  excerpt?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  featuredImage?: string;

  @IsDateString()
  @IsOptional()
  scheduledAt?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  seoTitle?: string;

  @IsString()
  @IsOptional()
  seoDescription?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  seoKeywords?: string[];

  @IsInt()
  @IsOptional()
  @Min(0)
  orderIndex?: number;

  @IsBoolean()
  @IsOptional()
  isNavMenu?: boolean;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  changeSummary?: string;
}

export class PublishPageDto {
  @IsEnum(CmsContentStatus)
  status!: CmsContentStatus;

  @IsDateString()
  @IsOptional()
  scheduledAt?: string;

  @IsString()
  @IsOptional()
  rejectionReason?: string;
}
