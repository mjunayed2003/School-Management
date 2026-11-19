import { IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class OpenRegisterDto {
  @IsInt()
  @Min(0)
  openingCashMinorUnits!: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  notes?: string;
}

export class CloseRegisterDto {
  @IsInt()
  @Min(0)
  closingCashActualMinorUnits!: number;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  notes?: string;
}
