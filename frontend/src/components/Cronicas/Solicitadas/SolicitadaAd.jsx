import React from "react";
import { Link } from "react-router-dom";

import { plural } from "../../../helpers/cronicas/contentSummary";
import {
  countReactions,
  fullName,
  titleSize,
  waitsDescargo,
} from "../../../helpers/cronicas/solicitadas";

const Photo = ({ url }) => (
  <div className="crs-print">
    <img src={url} alt="" loading="lazy" />
  </div>
);

/* Las secretas: se sabe cuántas hay, nada más */
export const SecretAd = ({ count, width }) => (
  <div className={`crs-ad crs-ad--secret crs-col-${width}`}>
    <h2>{count === 1 ? "Hay una secreta" : `Hay ${count} secretas`}</h2>
    <div className="crs-redacted" aria-hidden="true">
      <i></i>
      <i></i>
      <i></i>
    </div>
    <small>Solo las leen los administradores.</small>
  </div>
);

/* Un aviso del diario. Abre la solicitada completa.
   compact: sin foto, para el adelanto de la portada. */
const SolicitadaAd = ({ solicitada, width, frame, compact = false }) => {
  const { _id, title, text, authorId, taggedId, reply } = solicitada;
  const photo = compact ? null : solicitada.images[0]?.url;
  const isPoster = solicitada.purpose === "premio" && Boolean(taggedId);
  const waiting = waitsDescargo(solicitada);
  const reactions = countReactions(solicitada);

  const notes = [
    solicitada.visibility === "private" && "Privada",
    reply && `Con descargo de ${fullName(taggedId)}`,
    isPoster && waiting && "Espera descargo",
    solicitada.videos.length > 0 && "Con video",
    solicitada.audios.length > 0 && "Con audio",
    reactions > 0 && plural(reactions, "reacción", "reacciones"),
  ].filter(Boolean);

  const look = isPoster ? "poster" : photo ? "photo" : frame;
  const heading = <h2 className={titleSize(title)}>{title}</h2>;

  return (
    <Link
      className={`crs-ad crs-ad--${look} crs-col-${width}`}
      to={`/cronicas/solicitadas/${_id}`}
    >
      {!isPoster && heading}
      <div className={photo ? "crs-ad-split" : "crs-ad-body"}>
        {photo && <Photo url={photo} />}
        <div className="crs-ad-body">
          {isPoster && (
            <>
              <small>Se postula a</small>
              <strong>{fullName(taggedId)}</strong>
              {heading}
            </>
          )}
          <p>{text}</p>
          {isPoster ? (
            <small className="crs-ad-by">Lo postula {fullName(authorId)}</small>
          ) : (
            <div className="crs-signature">{fullName(authorId)}</div>
          )}
          {notes.length > 0 && (
            <small className="crs-ad-notes">{notes.join(" · ")}</small>
          )}
        </div>
      </div>
      {!isPoster && !compact && waiting && (
        <div className="crs-reserved">
          Espacio reservado para el descargo de {fullName(taggedId)}
        </div>
      )}
    </Link>
  );
};

export default SolicitadaAd;
