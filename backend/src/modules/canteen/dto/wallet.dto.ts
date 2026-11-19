import {
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateWalletDto {
  @IsUUID()
  @IsNotEmpty()
  studentId!: string;

  @IsString()
  @IsOptional()
  @MaxLength(64)
  cardUidHash?: string;

  @IsString()
  @IsOptional()
  @MaxLength(128)
  qrCodeToken?: string;
}

export class TopupWalletDto {
  @IsUUID()
  @IsNotEmpty()
  walletId!: string;

  @IsInt()
  @Min(100) // Minimum 1 BDT (100 poisha)
  amountMinorUnits!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  idempotencyKey!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  referenceId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  reason?: string;
}

export class UpdateWalletLimitsDto {
  @IsInt()
  @IsOptional()
  @Min(0)
  dailySpendingLimitMinorUnits?: number;

  @IsInt()
  @IsOptional()
  @Min(0)
  offlineDailyLimitMinorUnits?: number;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  restrictedItemCategories?: string[];

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  restrictedAllergens?: string[];
}
