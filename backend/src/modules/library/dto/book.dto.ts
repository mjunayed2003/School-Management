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
import { LibraryBookLanguage, LibraryCopyCondition, LibraryCopyStatus } from '../library.types.js';

export class CreateLibraryCategoryDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  code!: string;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  description?: string;
}

export class CreateLibraryBookDto {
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
  @MaxLength(255)
  titleAr?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  author!: string;

  @IsString()
  @IsOptional()
  @MaxLength(150)
  publisher?: string;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  isbn?: string;

  @IsInt()
  @IsOptional()
  publicationYear?: number;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  edition?: string;

  @IsEnum(LibraryBookLanguage)
  @IsNotEmpty()
  language!: LibraryBookLanguage;

  @IsUUID('4')
  @IsNotEmpty()
  categoryId!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  callNumber?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  shelfLocation?: string;

  @IsInt()
  @Min(0)
  priceMinorUnits!: number;
}

export class AddBookCopiesDto {
  @IsInt()
  @Min(1)
  @Max(200)
  numberOfCopies!: number;

  @IsEnum(LibraryCopyCondition)
  @IsOptional()
  condition?: LibraryCopyCondition;

  @IsString()
  @IsOptional()
  @MaxLength(20)
  barcodePrefix?: string;
}

export class SearchBooksQueryDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  q?: string;

  @IsUUID('4')
  @IsOptional()
  categoryId?: string;

  @IsEnum(LibraryBookLanguage)
  @IsOptional()
  language?: LibraryBookLanguage;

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

export class UpdateCopyStatusDto {
  @IsEnum(LibraryCopyStatus)
  @IsNotEmpty()
  status!: LibraryCopyStatus;

  @IsEnum(LibraryCopyCondition)
  @IsOptional()
  condition?: LibraryCopyCondition;

  @IsString()
  @IsOptional()
  @MaxLength(255)
  damageNotes?: string;
}
