import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UploadLessonAttachmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  title!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  fileContentBase64!: string;
}
