import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import "./SolicitadasStyles.css";
import { plural } from "../../../helpers/cronicas/contentSummary";
import { pageSize, splitPages } from "../../../helpers/cronicas/newspaper";
import {
  hiddenCount,
  openSummary,
} from "../../../helpers/cronicas/solicitadas";
import {
  fetchOpenSolicitadas,
  solicitadaKeys,
} from "../../../reactquery/cronica/solicitadas";
import PublishLink from "./PublishLink";
import SolicitadaAd from "./SolicitadaAd";

/* Ancho de cada aviso según cuántos haya */
const WIDTHS = { 1: [12], 2: [7, 5], 3: [5, 4, 3] };
const FRAMES = ["plain", "double", "frame"];

/* El diario apoyado en la portada de Crónicas: las tres últimas solicitadas */
const SolicitadasTeaser = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: solicitadaKeys.open(),
    queryFn: fetchOpenSolicitadas,
  });

  if (isError) return null;
  // Reserva el lugar: la portada no salta cuando llegan los datos
  if (isLoading) return <section className="crs-teaser crs-teaser--loading" />;

  const { year, solicitadas, privateCount } = data;
  const last = solicitadas.slice(0, 3);
  const pageCount = splitPages(
    solicitadas,
    pageSize(),
    hiddenCount(solicitadas, privateCount),
  ).length;

  return (
    <section className="crs-teaser">
      <div className="crs-inner">
        <div className={`crs-stack${pageCount > 1 ? " crs-stack--more" : ""}`}>
          <div className="crs-sheet crs-sheet--inner">
            <div className="crs-folio">
              <div>El Rincón de Chacho</div>
              <div>Para la crónica {year}</div>
            </div>
            <header className="crs-masthead">
              <h2>Solicitadas</h2>
              <PublishLink />
            </header>

            {last.length > 0 ? (
              <div className="crs-page crs-page--teaser">
                {last.map((solicitada, index) => (
                  <SolicitadaAd
                    key={solicitada._id}
                    solicitada={solicitada}
                    width={WIDTHS[last.length][index]}
                    frame={FRAMES[index]}
                    compact
                  />
                ))}
              </div>
            ) : (
              <div className="crs-empty">
                <h3>El año se está escribiendo</h3>
                <p>
                  {privateCount > 0 &&
                    `Ya hay ${openSummary(solicitadas, privateCount)}. `}
                  ¿Pasó algo que no puede faltar en la próxima crónica? Pedilo
                  con una solicitada.
                </p>
              </div>
            )}

            {last.length > 0 && (
              <Link className="crs-open" to="/cronicas/solicitadas">
                Abrir el diario: {openSummary(solicitadas, privateCount)}
                {pageCount > 1 &&
                  ` en ${plural(pageCount, "página", "páginas")}`}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default SolicitadasTeaser;
