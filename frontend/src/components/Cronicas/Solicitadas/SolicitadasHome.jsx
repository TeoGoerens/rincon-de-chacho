//Import React & Hooks
import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

//Import CSS & styles
import "./SolicitadasStyles.css";

//Import helpers
import {
  hiddenCount,
  openSummary,
} from "../../../helpers/cronicas/solicitadas";

//Import React Query functions
import {
  fetchOpenSolicitadas,
  solicitadaKeys,
} from "../../../reactquery/cronica/solicitadas";

//Import components
import Newspaper, { INDEX } from "./Newspaper";
import PublishLink from "./PublishLink";

const FILTERS = [
  { id: "todas", label: "Todas", test: () => true },
  {
    id: "cronica",
    label: "Crónica",
    test: ({ purpose }) => purpose === "cronica",
  },
  {
    id: "premio",
    label: "Premios",
    test: ({ purpose }) => purpose === "premio",
  },
];

//----------------------------------------
//COMPONENT
//----------------------------------------

const SolicitadasHome = () => {
  // En la dirección: al volver de una solicitada se cae en la misma página
  const [params, setParams] = useSearchParams();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: solicitadaKeys.open(),
    queryFn: fetchOpenSolicitadas,
  });

  if (isLoading || isError) {
    return (
      <div className="crs crs--state">
        <p>{isLoading ? "Cargando solicitadas..." : error.message}</p>
      </div>
    );
  }

  const { year, solicitadas, privateCount } = data;
  // Un filtro sin resultados no se ofrece
  const filters = FILTERS.filter(({ test }) => solicitadas.some(test));
  const filter =
    filters.find(({ id }) => id === params.get("ver")) ?? FILTERS[0];

  const page = params.get("pagina") ?? 1;

  const goTo = (ver, pagina) =>
    setParams(
      {
        ...(ver !== FILTERS[0].id && { ver }),
        ...(pagina !== 1 && { pagina }),
      },
      { replace: true },
    );

  return (
    <div className="crs">
      <div className="crs-inner">
        <Newspaper
          back={
            <Link className="crs-back" to="/cronicas">
              <i className="fa-solid fa-arrow-left"></i>
              <b>Crónicas</b>
            </Link>
          }
          solicitadas={solicitadas.filter(filter.test)}
          secretCount={
            filter === FILTERS[0] ? hiddenCount(solicitadas, privateCount) : 0
          }
          summary={openSummary(solicitadas, privateCount)}
          page={page}
          onPage={(pagina) => goTo(filter.id, pagina)}
          filters={
            solicitadas.length > 3 && (
              <div className="crs-filters">
                {filters.map(({ id, label }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === filter.id}
                    onClick={() => goTo(id, page === INDEX ? INDEX : 1)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )
          }
          empty={
            <div className="crs-empty">
              <h3>Esta página está en blanco</h3>
              <p>
                Contá algo que haya pasado este año o postulá a alguien para un
                premio. Podés sumar fotos, un video o un audio como prueba.
              </p>
            </div>
          }
        >
          <div className="crs-folio">
            <div>El Rincón de Chacho</div>
            <div>Para la crónica {year}</div>
          </div>
          <header className="crs-masthead">
            <h1>Solicitadas</h1>
            <PublishLink />
          </header>
        </Newspaper>
      </div>
    </div>
  );
};

export default SolicitadasHome;
