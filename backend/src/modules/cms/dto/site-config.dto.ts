import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CMS_TEMPLATE_KEYS, type CmsTemplateKey } from '../cms-templates.catalog.js';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
// Only allow safe relative upload/asset paths or https:// URLs (blocks javascript:, data:, vbscript:, file:)
const SAFE_IMAGE_URL_REGEX =
  /^(?:\/(?:uploads|branding\/assets|api\/v1\/cms)\/[A-Za-z0-9._/%-]+|https:\/\/[^\s"'<>]+)$/;

export class CmsHeroSlideDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @Matches(SAFE_IMAGE_URL_REGEX, {
    message: 'slide imageUrl must be a safe relative media path or https:// URL',
  })
  imageUrl!: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  captionEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  captionBn?: string | null;
}

export class CmsStatItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  labelEn!: string;

  @IsString()
  @IsOptional()
  @MaxLength(60)
  labelBn?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  value!: string;
}

export class CmsSectionVisibilityDto {
  @IsBoolean()
  @IsOptional()
  notices?: boolean;

  @IsBoolean()
  @IsOptional()
  news?: boolean;

  @IsBoolean()
  @IsOptional()
  gallery?: boolean;

  @IsBoolean()
  @IsOptional()
  staff?: boolean;

  @IsBoolean()
  @IsOptional()
  admissions?: boolean;

  @IsBoolean()
  @IsOptional()
  principalMessage?: boolean;

  @IsBoolean()
  @IsOptional()
  stats?: boolean;

  @IsBoolean()
  @IsOptional()
  portals?: boolean;
}

export class UpdateSiteConfigDto {
  @IsString()
  @IsIn(CMS_TEMPLATE_KEYS)
  templateKey!: CmsTemplateKey;

  @IsString()
  @IsOptional()
  @Matches(HEX_COLOR_REGEX, {
    message: 'primaryColor must be a valid 6-digit hex color (e.g. #2E7D32)',
  })
  primaryColor?: string | null;

  @IsString()
  @IsOptional()
  @Matches(HEX_COLOR_REGEX, {
    message: 'accentColor must be a valid 6-digit hex color (e.g. #1B5E20)',
  })
  accentColor?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  taglineEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  taglineBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  heroTitleEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  heroTitleBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(1500)
  heroSubtitleEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(1500)
  heroSubtitleBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  @Matches(SAFE_IMAGE_URL_REGEX, {
    message: 'heroBannerUrl must be a safe relative media path or https:// URL',
  })
  heroBannerUrl?: string | null;

  @IsArray()
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => CmsHeroSlideDto)
  @IsOptional()
  heroSlides?: CmsHeroSlideDto[];

  @IsString()
  @IsOptional()
  @MaxLength(20)
  establishedYear?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  eiinNumber?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  schoolCode?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  collegeCode?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  chairmanNameEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  chairmanNameBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  chairmanTitleEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  chairmanTitleBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  @Matches(SAFE_IMAGE_URL_REGEX, {
    message: 'chairmanPhotoUrl must be a safe relative media path or https:// URL',
  })
  chairmanPhotoUrl?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(3000)
  chairmanMessageEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(3000)
  chairmanMessageBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  principalNameEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  principalNameBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  principalTitleEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(120)
  principalTitleBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  @Matches(SAFE_IMAGE_URL_REGEX, {
    message: 'principalPhotoUrl must be a safe relative media path or https:// URL',
  })
  principalPhotoUrl?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(3000)
  principalMessageEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(3000)
  principalMessageBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(4000)
  aboutBodyEn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(4000)
  aboutBodyBn?: string | null;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  @Matches(SAFE_IMAGE_URL_REGEX, {
    message: 'aboutImageUrl must be a safe relative media path or https:// URL',
  })
  aboutImageUrl?: string | null;

  @IsArray()
  @ArrayMaxSize(4)
  @ValidateNested({ each: true })
  @Type(() => CmsStatItemDto)
  @IsOptional()
  stats?: CmsStatItemDto[];

  @ValidateNested()
  @Type(() => CmsSectionVisibilityDto)
  @IsOptional()
  sectionVisibility?: CmsSectionVisibilityDto;
}
