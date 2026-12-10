import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Res,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AdminAuthGuard } from '../auth/admin-auth.guard';
import { AlbunsService } from './albuns.service';
import { AddPhotoUrlDto } from './dto/add-photo-url.dto';
import { CreateAlbumDto } from './dto/create-album.dto';
import { UpdateAlbumDto } from './dto/update-album.dto';

@Controller('albuns')
export class AlbunsController {
  constructor(private readonly albunsService: AlbunsService) {}

  @Get()
  listAlbuns() {
    return this.albunsService.listAlbuns();
  }

  @Get('media/:albumId/:filename')
  async serveLocalMedia(
    @Param('albumId') albumId: string,
    @Param('filename') filename: string,
    @Res() response: Response,
  ) {
    const media = await this.albunsService.getLocalPhoto(albumId, filename);
    response.setHeader('Content-Type', media.contentType);
    response.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    response.send(media.buffer);
  }

  @Get(':id')
  getAlbum(@Param('id') id: string) {
    return this.albunsService.getAlbum(id);
  }

  @Post()
  @UseGuards(AdminAuthGuard)
  createAlbum(@Body() body: CreateAlbumDto) {
    return this.albunsService.createAlbum(body);
  }

  @Put(':id')
  @UseGuards(AdminAuthGuard)
  updateAlbum(@Param('id') id: string, @Body() body: UpdateAlbumDto) {
    return this.albunsService.updateAlbum(id, body);
  }

  @Delete(':id')
  @UseGuards(AdminAuthGuard)
  deleteAlbum(@Param('id') id: string) {
    return this.albunsService.deleteAlbum(id);
  }

  @Post(':id/fotos')
  @UseGuards(AdminAuthGuard)
  @UseInterceptors(
    FilesInterceptor('photos', 20, {
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  uploadPhotos(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body('caption') caption?: string,
  ) {
    return this.albunsService.uploadPhotos(id, files, caption);
  }

  @Post(':id/fotos/url')
  @UseGuards(AdminAuthGuard)
  addPhotoByUrl(@Param('id') id: string, @Body() body: AddPhotoUrlDto) {
    return this.albunsService.addPhotoByUrl(id, body);
  }

  @Delete(':id/fotos/:photoId')
  @UseGuards(AdminAuthGuard)
  deletePhoto(@Param('id') id: string, @Param('photoId') photoId: string) {
    return this.albunsService.deletePhoto(id, photoId);
  }
}
