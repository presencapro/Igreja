import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateAlbumDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'O título do álbum deve ter pelo menos 2 caracteres.' })
  @MaxLength(120)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  coverUrl?: string;
}
