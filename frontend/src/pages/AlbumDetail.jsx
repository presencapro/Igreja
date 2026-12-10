import { useContext, useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Download,
  Images,
  X,
} from "lucide-react";
import { AlbunsContext, resolveAlbumPhotoUrl } from "../context/AlbunsContext";
import styles from "./Albuns.module.css";

export default function AlbumDetail() {
  const { id } = useParams();
  const { albuns, fetchAlbum } = useContext(AlbunsContext);

  const [album, setAlbum] = useState(
    () => albuns.find((a) => a.id === id || a.slug === id) ?? null
  );
  const [loading, setLoading] = useState(album === null);
  const [notFound, setNotFound] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);

    fetchAlbum(id).then((data) => {
      if (!active) return;
      if (data) {
        setAlbum(data);
      } else {
        setNotFound(true);
      }
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [id, fetchAlbum]);

  const photos = album?.photos || [];

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);

  const showPrev = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev - 1 + photos.length) % photos.length
    );
  }, [photos.length]);

  const showNext = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev + 1) % photos.length
    );
  }, [photos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") closeLightbox();
      if (event.key === "ArrowLeft") showPrev();
      if (event.key === "ArrowRight") showNext();
    };
    window.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [lightboxIndex, closeLightbox, showPrev, showNext]);

  if (loading) {
    return (
      <div className="container">
        <div className={styles.loading}>Carregando álbum...</div>
      </div>
    );
  }

  if (notFound || !album) {
    return (
      <div className="container">
        <div className={styles.emptyState}>
          <Camera size={40} className={styles.emptyIcon} />
          <h2>Álbum não encontrado</h2>
          <p>Este álbum pode ter sido removido ou o link está incorreto.</p>
          <Link to="/albuns" className={styles.backBtn}>
            <ArrowLeft size={16} /> Voltar para o Álbum de Fotos
          </Link>
        </div>
      </div>
    );
  }

  const activePhoto =
    lightboxIndex !== null && photos[lightboxIndex]
      ? photos[lightboxIndex]
      : null;

  return (
    <div className="container">
      <div className={styles.detailTopBar}>
        <Link to="/albuns" className={styles.backLink}>
          <ArrowLeft size={16} /> Todos os álbuns
        </Link>
      </div>

      <header className={styles.detailHeader}>
        <div className={styles.detailMeta}>
          {album.date && (
            <span>
              <Calendar size={15} />
              {album.date}
            </span>
          )}
          <span>
            <Images size={15} />
            {photos.length} {photos.length === 1 ? "foto" : "fotos"}
          </span>
        </div>
        <h1 className={styles.detailTitle}>{album.title}</h1>
        {album.description && (
          <p className={styles.detailDescription}>{album.description}</p>
        )}
      </header>

      {photos.length === 0 ? (
        <div className={styles.emptyState}>
          <Camera size={38} className={styles.emptyIcon} />
          <p>Nenhuma foto adicionada a este álbum ainda.</p>
        </div>
      ) : (
        <div className={styles.photosGrid}>
          {photos.map((photo, index) => {
            const src = resolveAlbumPhotoUrl(photo.url);
            return (
              <button
                key={photo.id}
                type="button"
                className={styles.photoTile}
                onClick={() => setLightboxIndex(index)}
                aria-label={photo.caption || `Abrir foto ${index + 1}`}
              >
                <img
                  src={src}
                  alt={photo.caption || `${album.title} - foto ${index + 1}`}
                  className={styles.photoImg}
                  loading="lazy"
                />
                {photo.caption && (
                  <span className={styles.photoCaptionOverlay}>
                    {photo.caption}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {activePhoto && (
        <div
          className={styles.lightboxBackdrop}
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
        >
          <div
            className={styles.lightboxDialog}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.lightboxHeader}>
              <span className={styles.lightboxCounter}>
                {lightboxIndex + 1} / {photos.length}
              </span>
              <div className={styles.lightboxActions}>
                <a
                  href={resolveAlbumPhotoUrl(activePhoto.url)}
                  download
                  target="_blank"
                  rel="noreferrer"
                  className={styles.lightboxIconBtn}
                  title="Baixar / abrir imagem original"
                >
                  <Download size={18} />
                </a>
                <button
                  type="button"
                  className={styles.lightboxIconBtn}
                  onClick={closeLightbox}
                  aria-label="Fechar"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            <div className={styles.lightboxStage}>
              {photos.length > 1 && (
                <button
                  type="button"
                  className={`${styles.lightboxNavBtn} ${styles.lightboxPrev}`}
                  onClick={showPrev}
                  aria-label="Foto anterior"
                >
                  <ChevronLeft size={28} />
                </button>
              )}

              <img
                src={resolveAlbumPhotoUrl(activePhoto.url)}
                alt={activePhoto.caption || album.title}
                className={styles.lightboxImg}
              />

              {photos.length > 1 && (
                <button
                  type="button"
                  className={`${styles.lightboxNavBtn} ${styles.lightboxNext}`}
                  onClick={showNext}
                  aria-label="Próxima foto"
                >
                  <ChevronRight size={28} />
                </button>
              )}
            </div>

            {activePhoto.caption && (
              <p className={styles.lightboxCaption}>{activePhoto.caption}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
