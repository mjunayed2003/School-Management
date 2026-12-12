import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { CanteenItemCategory } from '@prisma/client';

export class CreateMenuItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsEnum(CanteenItemCategory)
  @IsOptional()
  category?: CanteenItemCategory = 'SNACK';

  @IsInt()
  @Min(0)
  priceMinorUnits!: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  costMinorUnits?: number;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  allergens?: string[];

  @IsBoolean()
  @IsOptional()
  isVegetarian?: boolean;

  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;

  @IsUUID()
  @IsOptional()
  inventoryItemId?: string;
}

export class UpdateMenuItemDto {
  @IsString()
  @IsOptional()
  @MaxLength(150)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsEnum(CanteenItemCategory)
  @IsOptional()
  category?: CanteenItemCategory;

  @IsInt()
  @IsOptional()
  @Min(0)
  priceMinorUnits?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  costMinorUnits?: number;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  allergens?: string[];

  @IsBoolean()
  @IsOptional()
  isVegetarian?: boolean;

  @IsBoolean()
  @IsOptional()
  isAvailable?: boolean;

  @IsUUID()
  @IsOptional()
  inventoryItemId?: string;
}

export class ListMenuItemsQueryDto {
  @IsEnum(CanteenItemCategory)
  @IsOptional()
  category?: CanteenItemCategory;

  @IsBoolean()
  @IsOptional()
  availableOnly?: boolean;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  q?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  page?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  @Max(100)
  limit?: number;
}
