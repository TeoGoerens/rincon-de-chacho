import React, { useState } from "react";
import Lightbox from "../CronicaArticle/Lightbox";

/* Fotos, video y audio de una solicitada o de un descargo */
const SolicitadaMedia = ({ media, owner }) => {
  const [openPhoto, setOpenPhoto] = useState(null);
  const { images, videos, audios } = media;
  const photos = images.map(({ url }) => ({ url, caption: "" }));

  return (
    <>
      {photos.length > 0 && (
        <div className="crs-photos" data-count={photos.length}>
          {photos.map(({ url }, index) => (
            <button
              key={url}
              type="button"
              aria-label={`Ampliar foto ${index + 1} de ${owner}`}
              onClick={() => setOpenPhoto(index)}
            >
              <img src={url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      )}
      {videos.map(({ url }) => (
        <video
          key={url}
          className="crs-video"
          src={url}
          controls
          playsInline
          preload="metadata"
        />
      ))}
      {audios.map(({ url }) => (
        <audio
          key={url}
          className="crs-audio"
          src={url}
          controls
          preload="metadata"
        />
      ))}
      {openPhoto !== null && (
        <Lightbox
          photos={photos}
          index={openPhoto}
          onChange={setOpenPhoto}
          onClose={() => setOpenPhoto(null)}
        />
      )}
    </>
  );
};

export default SolicitadaMedia;
