//Import React & Hooks
import React, { useMemo, useState } from "react";

//Import CSS & styles
import "./CronicaBody.css";
import "./CronicaArticleStyles.css";

//Import helpers
import { formatDate } from "../../../helpers/dateFormatter";
import {
  isBodyEmpty,
  mediaUrlsInBody,
  readingMinutes,
  renderCronicaBody,
} from "../../../helpers/cronicas/cronicaBody";

//Import components
import Lightbox from "./Lightbox";
import authorPhoto from "../../../assets/photos/chacho-home.png";

const AUTHOR = "Rafa Giaccio";

//----------------------------------------
//COMPONENT
//----------------------------------------

/* La crónica en sí: portada, relato y galería. La usan la página pública y
   la vista previa del admin, para que la previa sea exactamente lo que se
   publica. children se dibuja en la línea de datos de la portada. */
const CronicaArticle = ({ cronica, children }) => {
  const [openPhoto, setOpenPhoto] = useState(null);
  const { body, bodyFormat } = cronica;

  const html = useMemo(
    () => renderCronicaBody(body, bodyFormat),
    [body, bodyFormat],
  );
  const hasBody = useMemo(() => !isBodyEmpty(body), [body]);
  const minutes = useMemo(() => readingMinutes(body), [body]);

  // Lo que ya apareció en el relato no se repite al final
  const { images, videos, audios } = useMemo(() => {
    const used = mediaUrlsInBody(body);
    const unused = (list) => (list ?? []).filter((item) => !used.has(item.url));
    return {
      images: unused(cronica.images),
      videos: unused(cronica.videos),
      audios: unused(cronica.audios),
    };
  }, [body, cronica.images, cronica.videos, cronica.audios]);

  // El visor recorre todas las fotos en orden: primero relato, después galería
  const photos = useMemo(() => {
    const root = new DOMParser().parseFromString(html, "text/html");
    const inBody = [...root.querySelectorAll("img[src]")].map((image) => ({
      url: image.getAttribute("src"),
      caption:
        image.getAttribute("alt") ||
        image.closest("figure")?.querySelector("figcaption")?.textContent ||
        "",
    }));
    return [...inBody, ...images];
  }, [html, images]);

  const openByUrl = (url) => {
    const index = photos.findIndex((photo) => photo.url === url);
    if (index !== -1) setOpenPhoto(index);
  };

  return (
    <article className="cra">
      {/* ── Portada ── */}
      <header className="cra-hero">
        {cronica.heroImage && (
          <img
            className="cra-hero-image"
            src={cronica.heroImage}
            alt=""
            style={{ objectPosition: `50% ${cronica.heroFocusY ?? 50}%` }}
          />
        )}
        <div className="cra-hero-content">
          <span className="cra-year">{cronica.year}</span>
          <h1 className="cra-title">{cronica.title}</h1>
          <p className="cra-subtitle">{cronica.subtitle}</p>
          <div className="cra-meta">
            <img src={authorPhoto} alt="" />
            <div>
              <span className="cra-author">{AUTHOR}</span>
              <span className="cra-date">
                {formatDate(cronica.publishedDate)} · {minutes} min de lectura
              </span>
            </div>
            {children}
          </div>
        </div>
      </header>

      {/* ── Relato ── */}
      {hasBody && (
        <div
          className={`crb cra-body ${bodyFormat === "tiptap" ? "crb--opening" : "crb--legacy"}`}
          onClick={(e) => {
            if (e.target.tagName === "IMG")
              openByUrl(e.target.getAttribute("src"));
          }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}

      {/* ── Galería ── */}
      {images.length > 0 && (
        <section className="cra-section">
          <h2 className="cra-section-title">El año en fotos</h2>
          <div className="cra-gallery">
            {images.map((image) => (
              <button
                key={image.url}
                type="button"
                className="cra-photo"
                aria-label={
                  image.caption
                    ? `Ampliar foto: ${image.caption}`
                    : "Ampliar foto"
                }
                onClick={() => openByUrl(image.url)}
              >
                <img
                  src={image.url}
                  alt={image.caption}
                  loading="lazy"
                  decoding="async"
                />
                {image.caption && (
                  <span className="cra-photo-caption">{image.caption}</span>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {videos.length > 0 && (
        <section className="cra-section">
          <h2 className="cra-section-title">El año en movimiento</h2>
          <div
            className={`cra-videos${videos.length === 1 ? " cra-videos--single" : ""}`}
          >
            {videos.map((video) => (
              <figure key={video.url}>
                <video
                  src={video.url}
                  controls
                  preload="metadata"
                  playsInline
                />
                {video.caption && <figcaption>{video.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      {audios.length > 0 && (
        <section className="cra-section cra-section--narrow">
          <h2 className="cra-section-title">Para escuchar</h2>
          <div className="cra-audios">
            {audios.map((audio) => (
              <figure key={audio.url}>
                {audio.caption && <figcaption>{audio.caption}</figcaption>}
                <audio src={audio.url} controls preload="metadata" />
              </figure>
            ))}
          </div>
        </section>
      )}

      {openPhoto !== null && (
        <Lightbox
          photos={photos}
          index={openPhoto}
          onChange={setOpenPhoto}
          onClose={() => setOpenPhoto(null)}
        />
      )}
    </article>
  );
};

export default CronicaArticle;
