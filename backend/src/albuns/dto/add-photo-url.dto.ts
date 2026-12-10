import { IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';

export class AddPhotoUrlDto {
  @IsString()
  @IsUrl({}, { message: 'Informe uma URL válida para a imagem.' })
  @MaxLength(1500)
  url!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  caption?: string;
}
