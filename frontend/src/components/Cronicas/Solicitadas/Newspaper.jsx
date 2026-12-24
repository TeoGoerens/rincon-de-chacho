import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";

import {
  layoutPage,
  pageSize,
  splitPages,
} from "../../../helpers/cronicas/newspaper";
import { fullName } from "../../../helpers/cronicas/solicitadas";
import SolicitadaAd, { SecretAd } from "./SolicitadaAd";

export const INDEX = "indice";

const VIEWS = [
  { index: false, label: "Diario", icon: "fa-newspaper" },
  { index: true, label: "Índice", icon: "fa-list" },
];

/* Todos los títulos juntos, con la página en que está cada uno */
const TableOfContents = ({ pages }) => (
  <ol className="crs-toc">
    {pages.flatMap((ads, pageIndex) =>
      ads
        .filter(({ secretCount }) => !secretCount)
        .map(({ _id, title, authorId }) => (
          <li key={_id}>
            <Link to={`/cronicas/solicitadas/${_id}`}>
              <b>{title}</b>
              <i>{pageIndex + 1}</i>
              <small>{fullName(authorId)}</small>
            </Link>
          </li>
        )),
    )}
  </ol>
);

/* La hoja del diario: encabezado, una página de avisos y cómo pasarla.
   page y onPage los maneja quien la usa: un número, o "indice".
   back: el enlace para volver, arriba de la hoja. children: el encabezado. */
const Newspaper = ({
  solicitadas,
  secretCount = 0,
  summary,
  page,
  onPage,
  filters,
  empty,
  back,
  children,
}) => {
  const sheet = useRef(null);
  const [size] = useState(pageSize);
  const pages = splitPages(solicitadas, size, secretCount);
  const isIndex = page === INDEX && solicitadas.length > 0;
  // Una página que ya no existe (se borró algo, o cambió el filtro) cae en la última
  const current = Math.min(Math.max(Number(page) || 1, 1), pages.length || 1);

  const turn = (next) => {
    onPage(next);
    sheet.current.scrollIntoView();
  };

  return (
    <>
      <div className="crs-top">
        {back}
        {solicitadas.length > 0 && (
          <div className="crs-views" role="group" aria-label="Cómo verlas">
            {VIEWS.map(({ index, label, icon }) => (
              <button
                key={label}
                type="button"
                aria-pressed={index === isIndex}
                onClick={() => onPage(index ? INDEX : 1)}
              >
                <i className={`fa-solid ${icon}`}></i>
                <b>{label}</b>
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        ref={sheet}
        className={`crs-sheet${current > 1 || isIndex ? " crs-sheet--inner" : ""}`}
      >
        {children}

        {filters}

        {pages.length === 0 ? (
          empty
        ) : isIndex ? (
          <TableOfContents pages={pages} />
        ) : (
          <div className="crs-page" key={current}>
            {layoutPage(pages[current - 1], current).map(
              ({ ad, width, frame }) =>
                ad.secretCount ? (
                  <SecretAd key={ad._id} count={ad.secretCount} width={width} />
                ) : (
                  <SolicitadaAd
                    key={ad._id}
                    solicitada={ad}
                    width={width}
                    frame={frame}
                  />
                ),
            )}
          </div>
        )}

        {pages.length > 0 && (summary || pages.length > 1) && (
          <footer className="crs-pager">
            <small>{summary}</small>
            {pages.length > 1 && (
              <nav aria-label="Páginas del diario">
                {pages.map((_, index) => (
                  <button
                    key={index}
                    type="button"
                    aria-label={`Página ${index + 1}`}
                    aria-current={
                      !isIndex && index + 1 === current ? "page" : undefined
                    }
                    onClick={() => turn(index + 1)}
                  >
                    {index + 1}
                  </button>
                ))}
                {!isIndex && current < pages.length && (
                  <button
                    type="button"
                    className="crs-pager-next"
                    onClick={() => turn(current + 1)}
                  >
                    Dar vuelta la página
                  </button>
                )}
              </nav>
            )}
          </footer>
        )}
      </div>
    </>
  );
};

export default Newspaper;
