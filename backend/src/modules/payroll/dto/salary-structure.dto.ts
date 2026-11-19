import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class SalaryComponentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsEnum(['BASIC', 'ALLOWANCE', 'DEDUCTION'])
  @IsNotEmpty()
  type!: 'BASIC' | 'ALLOWANCE' | 'DEDUCTION';

  @IsEnum(['FIXED', 'PERCENTAGE'])
  @IsNotEmpty()
  calculation!: 'FIXED' | 'PERCENTAGE';

  @IsNumber()
  @Min(0)
  value!: number; // minor units if fixed, percentage if percentage
}

export class CreateSalaryStructureDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SalaryComponentDto)
  components!: SalaryComponentDto[];
}

export class UpdateSalaryStructureDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;

  @IsArray()
  @IsOptional()
  @ValidateNested({ each: true })
  @Type(() => SalaryComponentDto)
  components?: SalaryComponentDto[];

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
