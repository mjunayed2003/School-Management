import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { InventoryItemCategory } from '@prisma/client';

export class CreateInventoryItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  sku!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsEnum(InventoryItemCategory)
  @IsOptional()
  category?: InventoryItemCategory = 'OFFICE_SUPPLIES';

  @IsString()
  @IsNotEmpty()
  @MaxLength(30)
  unit!: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  unitCostMinorUnits?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  reorderThreshold?: number;
}

export class UpdateInventoryItemDto {
  @IsString()
  @IsOptional()
  @MaxLength(150)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  nameBn?: string;

  @IsEnum(InventoryItemCategory)
  @IsOptional()
  category?: InventoryItemCategory;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  unit?: string;

  @IsInt()
  @IsOptional()
  @Min(0)
  unitCostMinorUnits?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  reorderThreshold?: number;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class ListInventoryItemsQueryDto {
  @IsEnum(InventoryItemCategory)
  @IsOptional()
  category?: InventoryItemCategory;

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
