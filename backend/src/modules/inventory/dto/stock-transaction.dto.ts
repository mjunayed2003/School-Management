import {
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
import { InventoryTransactionType } from '@prisma/client';

export class RecordStockInDto {
  @IsUUID()
  @IsNotEmpty()
  storeId!: string;

  @IsUUID()
  @IsNotEmpty()
  itemId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  unitCostMinorUnits?: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class RecordStockOutDto {
  @IsUUID()
  @IsNotEmpty()
  storeId!: string;

  @IsUUID()
  @IsNotEmpty()
  itemId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class IssueToDepartmentDto {
  @IsUUID()
  @IsNotEmpty()
  storeId!: string;

  @IsUUID()
  @IsNotEmpty()
  itemId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsUUID()
  @IsNotEmpty()
  departmentId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  recipientName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class StockAdjustmentDto {
  @IsUUID()
  @IsNotEmpty()
  storeId!: string;

  @IsUUID()
  @IsNotEmpty()
  itemId!: string;

  // Quantity to adjust (can be positive for found stock, negative for damaged/lost stock)
  @IsInt()
  quantityDelta!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class ListStockTransactionsQueryDto {
  @IsUUID()
  @IsOptional()
  storeId?: string;

  @IsUUID()
  @IsOptional()
  itemId?: string;

  @IsEnum(InventoryTransactionType)
  @IsOptional()
  type?: InventoryTransactionType;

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
