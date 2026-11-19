import { IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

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
