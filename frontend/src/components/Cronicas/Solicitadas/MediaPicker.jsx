import React, { useEffect, useRef } from "react";
import { toast } from "react-toastify";

import useUploadQueue, {
  kindOf,
} from "../../Admin/AdminCronicas/Editor/useUploadQueue";
import { MEDIA_TYPES } from "../../../helpers/cronicas/solicitadas";

/* Adjuntar fotos, un video y un audio.
   setMedia es el setter del estado { images, videos, audios }.
   onBusy avisa si queda algo subiendo o que falló: no se puede publicar así. */
const MediaPicker = ({ media, setMedia, onBusy }) => {
  const inputs = useRef({});

  const { uploads, addFiles, retry, cancel } = useUploadQueue(
    ({ kind, url }) => {
      const { field } = MEDIA_TYPES.find((type) => type.kind === kind);
      setMedia((prev) => ({ ...prev, [field]: [...prev[field], { url }] }));
    },
    "/solicitadas/upload",
  );

  const busy = uploads.length > 0;
  useEffect(() => onBusy(busy), [busy, onBusy]);

  const countOf = ({ kind, field }) =>
    media[field].length + uploads.filter((u) => u.kind === kind).length;

  const handleFiles = (type, files) => {
    const valid = files.filter((file) => kindOf(file) === type.kind);
    if (valid.length < files.length) {
      toast.error(`Elegí ${type.what}: hay un archivo de otro tipo`);
    }
    const room = type.max - countOf(type);
    if (valid.length > room) toast.info(`Podés sumar hasta ${type.maxLabel}`);
    addFiles(valid.slice(0, room));
  };

  const remove = (field, url) =>
    setMedia((prev) => ({
      ...prev,
      [field]: prev[field].filter((item) => item.url !== url),
    }));

  return (
    <div className="crs-picker">
      <div className="crs-picker-buttons">
        {MEDIA_TYPES.map((type) => (
          <React.Fragment key={type.kind}>
            <button
              type="button"
              className="crs-btn"
              disabled={countOf(type) >= type.max}
              onClick={() => inputs.current[type.kind].click()}
            >
              <i className={`fa-solid ${type.icon}`}></i>
              <b>{type.label}</b>
            </button>
            <input
              ref={(element) => {
                inputs.current[type.kind] = element;
              }}
              type="file"
              hidden
              accept={type.accept}
              multiple={type.max > 1}
              onChange={(e) => {
                handleFiles(type, [...e.target.files]);
                e.target.value = "";
              }}
            />
          </React.Fragment>
        ))}
      </div>

      {(busy || MEDIA_TYPES.some(({ field }) => media[field].length > 0)) && (
        <ul className="crs-attachments">
          {MEDIA_TYPES.flatMap(({ kind, field, label }) =>
            media[field].map(({ url }) => (
              <li
                key={url}
                className={`crs-attachment crs-attachment--${kind}`}
              >
                {kind === "image" && <img src={url} alt="" />}
                {kind === "video" && (
                  <video src={url} muted preload="metadata" />
                )}
                {kind === "audio" && (
                  <audio src={url} controls preload="metadata" />
                )}
                <button
                  type="button"
                  className="crs-remove"
                  aria-label={`Quitar ${label.toLowerCase()}`}
                  onClick={() => remove(field, url)}
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </li>
            )),
          )}
          {uploads.map((upload) => (
            <li key={upload.id} className="crs-upload">
              <small>{upload.name}</small>
              {upload.status === "error" ? (
                <p>{upload.error}</p>
              ) : (
                <progress max="1" value={upload.progress} />
              )}
              <div>
                {upload.status === "error" && (
                  <button type="button" onClick={() => retry(upload.id)}>
                    Reintentar
                  </button>
                )}
                <button type="button" onClick={() => cancel(upload.id)}>
                  Quitar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default MediaPicker;
