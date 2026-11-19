import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { CmsContentStatus, CmsMediaType } from '../cms.types.js';

export class CreateGalleryAlbumDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  titleBn?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  coverImage?: string;

  @IsEnum(CmsContentStatus)
  @IsOptional()
  status?: CmsContentStatus = CmsContentStatus.DRAFT;

  @IsInt()
  @IsOptional()
  @Min(0)
  orderIndex?: number = 0;
}

export class CreateGalleryItemDto {
  @IsString()
  @IsNotEmpty()
  albumId!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  caption?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  captionBn?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  mediaUrl!: string;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  thumbnailUrl?: string;

  @IsEnum(CmsMediaType)
  @IsOptional()
  mediaType?: CmsMediaType = CmsMediaType.IMAGE;

  @IsInt()
  @IsOptional()
  @Min(0)
  orderIndex?: number = 0;
}
