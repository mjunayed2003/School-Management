import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsEnum,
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
import { CanteenPaymentMethod, CanteenSaleStatus } from '@prisma/client';

export class PosSaleItemDto {
  @IsUUID()
  @IsNotEmpty()
  menuItemId!: string;

  @IsInt()
  @Min(1)
  quantity!: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  unitPriceMinorUnits?: number;
}

export class CreatePosSaleDto {
  @IsEnum(CanteenPaymentMethod)
  @IsNotEmpty()
  paymentMethod!: CanteenPaymentMethod;

  @IsUUID()
  @IsOptional()
  walletId?: string;

  @IsUUID()
  @IsOptional()
  studentId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(64)
  cardUidHash?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  qrCodeToken?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PosSaleItemDto)
  items!: PosSaleItemDto[];

  @IsInt()
  @IsOptional()
  @Min(0)
  discountMinorUnits?: number;

  @IsUUID()
  @IsOptional()
  dailyRegisterId?: string;
}

export class OfflineSaleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  offlineSyncId!: string;

  @IsDateString()
  @IsNotEmpty()
  clientTimestamp!: string;

  @IsString()
  @IsOptional()
  @MaxLength(64)
  cardUidHash?: string;

  @IsUUID()
  @IsOptional()
  studentId?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PosSaleItemDto)
  items!: PosSaleItemDto[];

  @IsInt()
  @Min(0)
  totalAmountMinorUnits!: number;
}

export class OfflineSyncBatchDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OfflineSaleDto)
  sales!: OfflineSaleDto[];
}

export class RefundSaleDto {
  @IsUUID()
  @IsNotEmpty()
  saleId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reason!: string;
}

export class ListCanteenSalesQueryDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  q?: string;

  @IsEnum(CanteenSaleStatus)
  @IsOptional()
  status?: CanteenSaleStatus;

  @IsEnum(CanteenPaymentMethod)
  @IsOptional()
  paymentMethod?: CanteenPaymentMethod;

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
