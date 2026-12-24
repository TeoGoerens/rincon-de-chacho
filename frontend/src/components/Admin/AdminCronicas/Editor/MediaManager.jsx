import React, { useRef, useState } from "react";

import DeleteButton from "../../../Layout/Buttons/DeleteButton";
import InfoTip from "../../AdminProde/InfoTip";

const MAX_MOSAIC = 9;

const SECTIONS = [
  { kind: "image", field: "images", title: "Fotos" },
  { kind: "video", field: "videos", title: "Videos" },
  { kind: "audio", field: "audios", title: "Audios" },
];

/* --------------- TARJETA DE UN ARCHIVO --------------- */
const MediaCard = ({
  item,
  kind,
  index,
  total,
  used,
  isHero,
  selected,
  onToggleSelect,
  onCaption,
  onMove,
  onInsert,
  onHero,
  onDelete,
}) => {
  const [unplayable, setUnplayable] = useState(false);

  return (
    <li
      className={`cm-card cm-card--${kind}${selected ? " cm-card--selected" : ""}`}
    >
      <div className="cm-card-preview">
        {kind === "image" && (
          <img src={item.url} alt={item.caption} loading="lazy" />
        )}
        {kind === "video" && (
          <video
            src={item.url}
            controls
            preload="metadata"
            playsInline
            onError={() => setUnplayable(true)}
          />
        )}
        {kind === "audio" && (
          <audio
            src={item.url}
            controls
            preload="metadata"
            onError={() => setUnplayable(true)}
          />
        )}
        {kind === "image" && (
          <label
            className="cm-select"
            title="Seleccionar para armar un mosaico"
          >
            <input
              type="checkbox"
              checked={selected}
              onChange={onToggleSelect}
              aria-label="Seleccionar foto"
            />
          </label>
        )}
        {(isHero || used) && (
          <div className="cm-tags">
            {isHero && <span>Portada</span>}
            {used && <span>En el relato</span>}
          </div>
        )}
      </div>

      {unplayable && (
        <p className="cm-warning">
          Este navegador no lo puede reproducir. Convertilo a MP4 o MP3 para que
          lo vean todos.
        </p>
      )}

      <input
        className="cm-caption"
        value={item.caption}
        placeholder="Epígrafe (opcional)"
        aria-label="Epígrafe"
        onChange={(e) => onCaption(e.target.value)}
      />

      <div className="cm-card-actions">
        <button
          type="button"
          title="Insertar en el relato, donde está el cursor"
          aria-label="Insertar en el relato"
          onClick={onInsert}
        >
          <i className="fa-solid fa-arrow-turn-up"></i>
        </button>
        {kind === "image" && (
          <button
            type="button"
            title="Usar como portada"
            aria-label="Usar como portada"
            disabled={isHero}
            onClick={onHero}
          >
            <i className="fa-regular fa-image"></i>
          </button>
        )}
        <button
          type="button"
          title="Mover antes"
          aria-label="Mover antes"
          disabled={index === 0}
          onClick={() => onMove(-1)}
        >
          <i className="fa-solid fa-chevron-left"></i>
        </button>
        <button
          type="button"
          title="Mover después"
          aria-label="Mover después"
          disabled={index === total - 1}
          onClick={() => onMove(1)}
        >
          <i className="fa-solid fa-chevron-right"></i>
        </button>
        <DeleteButton onClick={onDelete} id={item.url} />
      </div>
    </li>
  );
};

/* --------------- SUBIDA EN CURSO --------------- */
const UploadRow = ({ upload, onRetry, onCancel }) => {
  const percent = Math.round(upload.progress * 100);
  const failed = upload.status === "error";

  return (
    <li className={`cm-upload${failed ? " cm-upload--error" : ""}`}>
      <span className="cm-upload-name">{upload.name}</span>
      <span className="cm-upload-state">
        {failed
          ? upload.error
          : upload.status === "queued"
            ? "En espera"
            : `${percent}%`}
      </span>
      {failed && (
        <button
          type="button"
          className="ce-btn"
          onClick={() => onRetry(upload.id)}
        >
          Reintentar
        </button>
      )}
      <button
        type="button"
        className="ce-btn"
        onClick={() => onCancel(upload.id)}
      >
        {failed ? "Descartar" : "Cancelar"}
      </button>
      {!failed && (
        <div className="cm-upload-track">
          <div style={{ width: `${percent}%` }} />
        </div>
      )}
    </li>
  );
};

/* --------------- GESTOR --------------- */
const MediaManager = ({
  media,
  heroImage,
  usedUrls,
  uploads,
  onFiles,
  onRetry,
  onCancel,
  onChange,
  onInsert,
  onInsertMosaic,
  onHero,
  onDelete,
}) => {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState([]);

  const chosen = media.images.filter((image) => selected.includes(image.url));

  const toggle = (url) =>
    setSelected((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url],
    );

  const move = (field, index, step) => {
    const list = [...media[field]];
    [list[index], list[index + step]] = [list[index + step], list[index]];
    onChange(field, list);
  };

  const setCaption = (field, url, caption) =>
    onChange(
      field,
      media[field].map((item) =>
        item.url === url ? { ...item, caption } : item,
      ),
    );

  const failedCount = uploads.filter((u) => u.status === "error").length;

  return (
    <section className="ce-card">
      <h2 className="ce-card-title">
        Fotos, videos y audios
        <InfoTip text="Subí todo junto. Lo que insertes en el relato aparece donde lo pongas; el resto se muestra en la galería, al final de la crónica. Para videos, MP4 es lo más compatible." />
      </h2>

      <div
        className={`cm-drop${dragging ? " cm-drop--active" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          onFiles(e.dataTransfer.files);
        }}
      >
        <i className="fa-solid fa-cloud-arrow-up"></i>
        <p>Arrastrá los archivos hasta acá</p>
        <button
          type="button"
          className="ce-btn ce-btn--primary"
          onClick={() => inputRef.current.click()}
        >
          Elegir archivos
        </button>
        <input
          ref={inputRef}
          type="file"
          multiple
          hidden
          accept="image/*,video/*,audio/*,.opus,.m4a"
          onChange={(e) => {
            onFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {uploads.length > 0 && (
        <div className="cm-uploads" aria-live="polite">
          <p className="cm-uploads-title">
            {uploads.length - failedCount > 0 &&
              `Subiendo: faltan ${uploads.length - failedCount}`}
            {failedCount > 0 && ` ${failedCount} con error`}
          </p>
          <ul>
            {uploads.map((upload) => (
              <UploadRow
                key={upload.id}
                upload={upload}
                onRetry={onRetry}
                onCancel={onCancel}
              />
            ))}
          </ul>
        </div>
      )}

      {chosen.length > 0 && (
        <div className="cm-selection">
          <span>
            {chosen.length}{" "}
            {chosen.length === 1 ? "foto seleccionada" : "fotos seleccionadas"}
          </span>
          <button
            type="button"
            className="ce-btn ce-btn--primary"
            disabled={chosen.length < 2 || chosen.length > MAX_MOSAIC}
            title={`Un mosaico lleva entre 2 y ${MAX_MOSAIC} fotos`}
            onClick={() => {
              onInsertMosaic(chosen);
              setSelected([]);
            }}
          >
            Insertar como mosaico
          </button>
          <button
            type="button"
            className="ce-btn"
            onClick={() => setSelected([])}
          >
            Deseleccionar
          </button>
        </div>
      )}

      {SECTIONS.map(({ kind, field, title }) =>
        media[field].length === 0 ? null : (
          <div key={field} className="cm-group">
            <h3>
              {title} <span>{media[field].length}</span>
            </h3>
            <ul className={`cm-grid cm-grid--${kind}`}>
              {media[field].map((item, index) => (
                <MediaCard
                  key={item.url}
                  item={item}
                  kind={kind}
                  index={index}
                  total={media[field].length}
                  used={usedUrls.has(item.url)}
                  isHero={item.url === heroImage}
                  selected={selected.includes(item.url)}
                  onToggleSelect={() => toggle(item.url)}
                  onCaption={(caption) => setCaption(field, item.url, caption)}
                  onMove={(step) => move(field, index, step)}
                  onInsert={() => onInsert(kind, item)}
                  onHero={() => onHero(item.url)}
                  onDelete={() => onDelete(field, item.url)}
                />
              ))}
            </ul>
          </div>
        ),
      )}
    </section>
  );
};

export default MediaManager;
