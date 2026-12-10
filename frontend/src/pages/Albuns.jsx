import { useContext } from "react";
import { Link } from "react-router-dom";
import { Camera, Calendar, Images, ArrowRight } from "lucide-react";
import { AlbunsContext, resolveAlbumPhotoUrl } from "../context/AlbunsContext";
import styles from "./Albuns.module.css";

export default function Albuns() {
  const { albuns, loading } = useContext(AlbunsContext);

  return (
    <div className="container">
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Álbum de Fotos</h1>
        <p className={styles.pageSubtitle}>
          Registros especiais de festas, celebrações, procissões e momentos de fé
          da nossa comunidade paroquial.
        </p>
      </header>

      {loading ? (
        <div className={styles.loading}>Carregando álbuns...</div>
      ) : albuns.length === 0 ? (
        <div className={styles.emptyState}>
          <Camera size={42} className={styles.emptyIcon} />
          <h2>Nenhum álbum publicado ainda</h2>
          <p>
            Em breve a secretaria paroquial publicará os registros fotográficos
            das nossas celebrações e eventos.
          </p>
        </div>
      ) : (
        <div className={styles.grid}>
          {albuns.map((album) => {
            const cover = resolveAlbumPhotoUrl(
              album.coverUrl || album.photos?.[0]?.url || ""
            );
            const photosCount = album.photosCount ?? album.photos?.length ?? 0;

            return (
              <Link
                key={album.id}
                to={`/albuns/${album.slug || album.id}`}
                className={styles.card}
              >
                <div className={styles.coverWrap}>
                  {cover ? (
                    <img
                      className={styles.coverImage}
                      src={cover}
                      alt={album.title}
                      loading="lazy"
                    />
                  ) : (
                    <div className={styles.coverPlaceholder}>
                      <Camera size={40} />
                    </div>
                  )}
                  <span className={styles.countBadge}>
                    <Images size={14} />
                    {photosCount} {photosCount === 1 ? "foto" : "fotos"}
                  </span>
                </div>

                <div className={styles.cardBody}>
                  {album.date && (
                    <span className={styles.albumDate}>
                      <Calendar size={14} />
                      {album.date}
                    </span>
                  )}
                  <h2 className={styles.cardTitle}>{album.title}</h2>
                  {album.description && (
                    <p className={styles.cardDescription}>{album.description}</p>
                  )}
                  <div className={styles.cardFooter}>
                    <span className={styles.openLink}>
                      Ver álbum <ArrowRight size={15} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
