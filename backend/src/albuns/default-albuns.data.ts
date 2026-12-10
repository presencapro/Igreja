export interface AlbumPhoto {
  id: string;
  url: string;
  caption?: string;
  storagePath?: string;
  localFile?: string;
  createdAt: string;
}

export interface Album {
  id: string;
  slug: string;
  title: string;
  description?: string;
  date?: string;
  coverUrl?: string;
  photos: AlbumPhoto[];
  createdAt: string;
  updatedAt: string;
}

export interface AlbunsData {
  albuns: Album[];
}

export const defaultAlbunsData: AlbunsData = {
  albuns: [],
};
