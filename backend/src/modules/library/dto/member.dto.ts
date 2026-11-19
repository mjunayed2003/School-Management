import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { LibraryMemberType } from '../library.types.js';

export class RegisterLibraryMemberDto {
  @IsEnum(LibraryMemberType)
  @IsNotEmpty()
  memberType!: LibraryMemberType;

  @IsUUID('4')
  @IsOptional()
  studentId?: string;

  @IsUUID('4')
  @IsOptional()
  teacherId?: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  cardNumber?: string;

  @IsInt()
  @IsOptional()
  @Min(1)
  maxBooksAllowed?: number;

  @IsInt()
  @IsOptional()
  @Min(1)
  issueDurationDays?: number;
}
