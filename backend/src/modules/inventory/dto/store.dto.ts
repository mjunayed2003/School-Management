import { IsBoolean, IsNotEmpty, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateStoreDto {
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
  @MaxLength(200)
  location?: string;

  @IsUUID()
  @IsOptional()
  managerUserId?: string;
}

export class UpdateStoreDto {
  @IsString()
  @IsOptional()
  @MaxLength(150)
  name?: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  location?: string;

  @IsUUID()
  @IsOptional()
  managerUserId?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
