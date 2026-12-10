import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { join } from 'path';
import { resolveSupabaseConfig } from '../config/supabase-env';
import {
  Album,
  AlbumPhoto,
  AlbunsData,
  defaultAlbunsData,
} from './default-albuns.data';
import { AddPhotoUrlDto } from './dto/add-photo-url.dto';
import { CreateAlbumDto } from './dto/create-album.dto';
import { UpdateAlbumDto } from './dto/update-album.dto';

const SUPPORTED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
};

const MAX_PHOTO_SIZE = 10 * 1024 * 1024; // 10 MB

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

@Injectable()
export class AlbunsService {
  private readonly mediaBucket = 'album-photos';
  private readonly dataDir = join(process.cwd(), 'data');
  private readonly filePath = join(this.dataDir, 'albuns.json');
  private readonly localMediaDir = join(this.dataDir, 'album-media');
  private supabase: SupabaseClient | null = null;

  constructor(private config: ConfigService) {
    const env =
      this.config.get<Record<string, string | undefined>>('env') ?? {};
    try {
      const { url, serviceKey } = resolveSupabaseConfig({
        ...process.env,
        ...env,
      });
      this.supabase = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
    } catch {
      this.supabase = null;
    }
  }

  // ==================== Persistência ====================

  private async getData(): Promise<AlbunsData> {
    const supabaseData = await this.getDataFromSupabase();
    if (supabaseData) {
      return supabaseData;
    }
    return this.readFileData();
  }

  private async saveData(data: AlbunsData): Promise<AlbunsData> {
    const saved = await this.saveDataInSupabase(data);
    if (saved) {
      return saved;
    }
    await this.writeFileData(data);
    return data;
  }

  private async getDataFromSupabase(): Promise<AlbunsData | null> {
    if (!this.supabase) return null;
    try {
      const { data, error } = await this.supabase
        .from('albuns_data')
        .select('payload')
        .eq('id', 'singleton')
        .single();
      if (error || !data?.payload) return null;
      const payload = data.payload as AlbunsData;
      if (!Array.isArray(payload.albuns)) return null;
      return payload;
    } catch {
      return null;
    }
  }

  private async saveDataInSupabase(
    data: AlbunsData,
  ): Promise<AlbunsData | null> {
    if (!this.supabase) return null;
    try {
      const { error } = await this.supabase
        .from('albuns_data')
        .upsert({ id: 'singleton', payload: data }, { onConflict: 'id' });
      if (error) return null;
      return data;
    } catch {
      return null;
    }
  }

  private async readFileData(): Promise<AlbunsData> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as AlbunsData;
      if (Array.isArray(parsed?.albuns)) {
        return parsed;
      }
      return { albuns: [] };
    } catch {
      await this.ensureDataDir();
      await this.writeFileData(defaultAlbunsData);
      return { albuns: [] };
    }
  }

  private async writeFileData(data: AlbunsData) {
    await this.ensureDataDir();
    await fs.writeFile(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  private async ensureDataDir() {
    await fs.mkdir(this.dataDir, { recursive: true });
  }

  // ==================== Consultas Públicas ====================

  async listAlbuns() {
    const data = await this.getData();
    return [...data.albuns]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .map((album) => ({
        ...album,
        coverUrl: album.coverUrl || album.photos?.[0]?.url || '',
        photosCount: album.photos?.length ?? 0,
      }));
  }

  async getAlbum(idOrSlug: string) {
    const data = await this.getData();
    const album = data.albuns.find(
      (item) => item.id === idOrSlug || item.slug === idOrSlug,
    );
    if (!album) {
      throw new NotFoundException('Álbum não encontrado.');
    }
    return {
      ...album,
      coverUrl: album.coverUrl || album.photos?.[0]?.url || '',
      photosCount: album.photos?.length ?? 0,
    };
  }

  // ==================== Gestão Admin ====================

  async createAlbum(dto: CreateAlbumDto): Promise<Album> {
    const title = dto.title?.trim();
    if (!title) {
      throw new BadRequestException('O título do álbum é obrigatório.');
    }

    const data = await this.getData();
    const baseSlug = slugify(title) || `album-${Date.now()}`;
    let slug = baseSlug;
    let counter = 2;
    while (data.albuns.some((item) => item.slug === slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const now = new Date().toISOString();
    const album: Album = {
      id: randomUUID(),
      slug,
      title,
      description: dto.description?.trim() || '',
      date: dto.date?.trim() || '',
      coverUrl: dto.coverUrl?.trim() || '',
      photos: [],
      createdAt: now,
      updatedAt: now,
    };

    data.albuns.unshift(album);
    await this.saveData(data);
    return album;
  }

  async updateAlbum(id: string, dto: UpdateAlbumDto): Promise<Album> {
    const data = await this.getData();
    const index = data.albuns.findIndex(
      (item) => item.id === id || item.slug === id,
    );
    if (index === -1) {
      throw new NotFoundException('Álbum não encontrado.');
    }

    const current = data.albuns[index];
    const updated: Album = {
      ...current,
      title: dto.title !== undefined ? dto.title.trim() || current.title : current.title,
      description:
        dto.description !== undefined
          ? dto.description.trim()
          : current.description,
      date: dto.date !== undefined ? dto.date.trim() : current.date,
      coverUrl:
        dto.coverUrl !== undefined ? dto.coverUrl.trim() : current.coverUrl,
      updatedAt: new Date().toISOString(),
    };

    data.albuns[index] = updated;
    await this.saveData(data);
    return updated;
  }

  async deleteAlbum(id: string) {
    const data = await this.getData();
    const index = data.albuns.findIndex(
      (item) => item.id === id || item.slug === id,
    );
    if (index === -1) {
      throw new NotFoundException('Álbum não encontrado.');
    }

    const [removed] = data.albuns.splice(index, 1);
    await this.saveData(data);

    // Limpeza assíncrona dos arquivos de mídia
    for (const photo of removed.photos || []) {
      await this.deleteStoredPhoto(photo);
    }

    return { deleted: true, id: removed.id };
  }

  async uploadPhotos(
    albumId: string,
    files: Express.Multer.File[],
    caption?: string,
  ): Promise<Album> {
    if (!files || files.length === 0) {
      throw new BadRequestException('Selecione ao menos uma foto para enviar.');
    }

    const data = await this.getData();
    const index = data.albuns.findIndex(
      (item) => item.id === albumId || item.slug === albumId,
    );
    if (index === -1) {
      throw new NotFoundException('Álbum não encontrado.');
    }

    const album = data.albuns[index];
    const cleanCaption = caption?.trim() || '';

    for (const file of files) {
      const ext = SUPPORTED_IMAGE_TYPES[file.mimetype];
      if (!ext) {
        throw new BadRequestException(
          `Formato não suportado (${file.originalname}). Envie JPG, PNG, WebP ou GIF.`,
        );
      }
      if (file.size > MAX_PHOTO_SIZE) {
        throw new BadRequestException(
          `A foto "${file.originalname}" excede o limite de 10 MB.`,
        );
      }
    }

    const createdPhotos: AlbumPhoto[] = [];
    for (const file of files) {
      const ext = SUPPORTED_IMAGE_TYPES[file.mimetype];
      const photoId = randomUUID();
      const stored = await this.storePhoto(album.id, photoId, ext, file);
      createdPhotos.push({
        id: photoId,
        url: stored.url,
        storagePath: stored.storagePath,
        localFile: stored.localFile,
        caption: cleanCaption,
        createdAt: new Date().toISOString(),
      });
    }

    album.photos = [...(album.photos || []), ...createdPhotos];
    if (!album.coverUrl && album.photos.length > 0) {
      album.coverUrl = album.photos[0].url;
    }
    album.updatedAt = new Date().toISOString();

    data.albuns[index] = album;
    await this.saveData(data);
    return album;
  }

  async addPhotoByUrl(albumId: string, dto: AddPhotoUrlDto): Promise<Album> {
    const data = await this.getData();
    const index = data.albuns.findIndex(
      (item) => item.id === albumId || item.slug === albumId,
    );
    if (index === -1) {
      throw new NotFoundException('Álbum não encontrado.');
    }

    const album = data.albuns[index];
    const photo: AlbumPhoto = {
      id: randomUUID(),
      url: dto.url.trim(),
      caption: dto.caption?.trim() || '',
      createdAt: new Date().toISOString(),
    };

    album.photos = [...(album.photos || []), photo];
    if (!album.coverUrl) {
      album.coverUrl = photo.url;
    }
    album.updatedAt = new Date().toISOString();

    data.albuns[index] = album;
    await this.saveData(data);
    return album;
  }

  async deletePhoto(albumId: string, photoId: string): Promise<Album> {
    const data = await this.getData();
    const index = data.albuns.findIndex(
      (item) => item.id === albumId || item.slug === albumId,
    );
    if (index === -1) {
      throw new NotFoundException('Álbum não encontrado.');
    }

    const album = data.albuns[index];
    const photoIndex = (album.photos || []).findIndex((p) => p.id === photoId);
    if (photoIndex === -1) {
      throw new NotFoundException('Foto não encontrada neste álbum.');
    }

    const [removed] = album.photos.splice(photoIndex, 1);
    if (album.coverUrl === removed.url) {
      album.coverUrl = album.photos[0]?.url || '';
    }
    album.updatedAt = new Date().toISOString();

    data.albuns[index] = album;
    await this.saveData(data);
    await this.deleteStoredPhoto(removed);
    return album;
  }

  // ==================== Armazenamento de Mídia ====================

  private async storePhoto(
    albumId: string,
    photoId: string,
    ext: string,
    file: Express.Multer.File,
  ): Promise<{ url: string; storagePath?: string; localFile?: string }> {
    const fileName = `${photoId}.${ext}`;
    const storagePath = `${albumId}/${fileName}`;

    // 1. Tenta Supabase Storage (produção)
    if (this.supabase) {
      try {
        const { error: bucketError } = await this.supabase.storage.getBucket(
          this.mediaBucket,
        );
        if (bucketError) {
          await this.supabase.storage.createBucket(this.mediaBucket, {
            public: true,
            fileSizeLimit: MAX_PHOTO_SIZE,
            allowedMimeTypes: Object.keys(SUPPORTED_IMAGE_TYPES),
          });
        }

        const { error: uploadError } = await this.supabase.storage
          .from(this.mediaBucket)
          .upload(storagePath, file.buffer, {
            cacheControl: '31536000',
            contentType: file.mimetype,
            upsert: true,
          });

        if (!uploadError) {
          const publicUrl = this.supabase.storage
            .from(this.mediaBucket)
            .getPublicUrl(storagePath).data.publicUrl;
          return { url: publicUrl, storagePath };
        }
      } catch {
        // Fallback para armazenamento local abaixo
      }
    }

    // 2. Fallback local (ambiente dev ou Supabase indisponível)
    const albumDir = join(this.localMediaDir, albumId);
    await fs.mkdir(albumDir, { recursive: true });
    await fs.writeFile(join(albumDir, fileName), file.buffer);
    return {
      url: `/albuns/media/${albumId}/${fileName}`,
      localFile: `${albumId}/${fileName}`,
    };
  }

  private async deleteStoredPhoto(photo: AlbumPhoto) {
    if (photo.storagePath && this.supabase) {
      try {
        await this.supabase.storage
          .from(this.mediaBucket)
          .remove([photo.storagePath]);
      } catch {
        // ignora erro de limpeza
      }
    }

    if (photo.localFile) {
      try {
        const target = join(this.localMediaDir, photo.localFile);
        await fs.unlink(target);
      } catch {
        // ignora erro de limpeza
      }
    }
  }

  async getLocalPhoto(albumId: string, filename: string) {
    if (
      albumId.includes('..') ||
      filename.includes('..') ||
      albumId.includes('/') ||
      filename.includes('/') ||
      albumId.includes('\\') ||
      filename.includes('\\')
    ) {
      throw new BadRequestException('Caminho inválido.');
    }

    const fullPath = join(this.localMediaDir, albumId, filename);
    try {
      const buffer = await fs.readFile(fullPath);
      const ext = filename.split('.').pop()?.toLowerCase() || 'jpg';
      const contentType =
        ext === 'png'
          ? 'image/png'
          : ext === 'webp'
            ? 'image/webp'
            : ext === 'gif'
              ? 'image/gif'
              : ext === 'avif'
                ? 'image/avif'
                : 'image/jpeg';
      return { buffer, contentType };
    } catch {
      throw new NotFoundException('Foto não encontrada.');
    }
  }
}
