import { createContext, useState, useEffect, useCallback } from "react";
import { BACKEND_URL } from "../utils/apiBase";

export const AlbunsContext = createContext();

const ADMIN_TOKEN_KEY = "paroquia-admin-token-v1";

export function resolveAlbumPhotoUrl(url) {
  if (!url) return "";
  if (url.startsWith("/api/albuns/media/")) {
    return url;
  }
  if (url.startsWith("/albuns/media/")) {
    return `${BACKEND_URL}${url}`;
  }
  return url;
}

export function AlbunsProvider({ children }) {
  const [albuns, setAlbuns] = useState([]);
  const [loading, setLoading] = useState(true);

  const getAdminHeaders = () => {
    const adminToken = localStorage.getItem(ADMIN_TOKEN_KEY);
    return adminToken ? { Authorization: `Bearer ${adminToken}` } : {};
  };

  const loadAlbuns = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${BACKEND_URL}/albuns`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setAlbuns(Array.isArray(data) ? data : []);
      }
    } catch {
      // backend indisponível
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlbuns();
  }, [loadAlbuns]);

  const fetchAlbum = useCallback(async (idOrSlug) => {
    try {
      const res = await fetch(`${BACKEND_URL}/albuns/${encodeURIComponent(idOrSlug)}`, {
        cache: "no-store",
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }, []);

  async function adminCreateAlbum(payload) {
    const res = await fetch(`${BACKEND_URL}/albuns`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAdminHeaders(),
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Não foi possível criar o álbum.");
    }
    const created = await res.json();
    await loadAlbuns();
    return created;
  }

  async function adminUpdateAlbum(id, payload) {
    const res = await fetch(`${BACKEND_URL}/albuns/${encodeURIComponent(id)}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        ...getAdminHeaders(),
      },
      credentials: "include",
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Não foi possível atualizar o álbum.");
    }
    const updated = await res.json();
    await loadAlbuns();
    return updated;
  }

  async function adminDeleteAlbum(id) {
    const res = await fetch(`${BACKEND_URL}/albuns/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: getAdminHeaders(),
      credentials: "include",
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Não foi possível excluir o álbum.");
    }
    await loadAlbuns();
  }

  async function adminUploadPhotos(albumId, files, caption = "") {
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append("photos", file);
    });
    if (caption.trim()) {
      formData.append("caption", caption.trim());
    }

    const res = await fetch(`${BACKEND_URL}/albuns/${encodeURIComponent(albumId)}/fotos`, {
      method: "POST",
      headers: getAdminHeaders(),
      credentials: "include",
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Não foi possível enviar as fotos.");
    }
    const updated = await res.json();
    await loadAlbuns();
    return updated;
  }

  async function adminAddPhotoByUrl(albumId, url, caption = "") {
    const res = await fetch(`${BACKEND_URL}/albuns/${encodeURIComponent(albumId)}/fotos/url`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...getAdminHeaders(),
      },
      credentials: "include",
      body: JSON.stringify({ url, caption }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Não foi possível adicionar a foto.");
    }
    const updated = await res.json();
    await loadAlbuns();
    return updated;
  }

  async function adminDeletePhoto(albumId, photoId) {
    const res = await fetch(
      `${BACKEND_URL}/albuns/${encodeURIComponent(albumId)}/fotos/${encodeURIComponent(photoId)}`,
      {
        method: "DELETE",
        headers: getAdminHeaders(),
        credentials: "include",
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message ?? "Não foi possível remover a foto.");
    }
    const updated = await res.json();
    await loadAlbuns();
    return updated;
  }

  return (
    <AlbunsContext.Provider
      value={{
        albuns,
        loading,
        loadAlbuns,
        fetchAlbum,
        resolveAlbumPhotoUrl,
        adminCreateAlbum,
        adminUpdateAlbum,
        adminDeleteAlbum,
        adminUploadPhotos,
        adminAddPhotoByUrl,
        adminDeletePhoto,
      }}
    >
      {children}
    </AlbunsContext.Provider>
  );
}
