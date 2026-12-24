import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import "./SolicitadasStyles.css";
import {
  fetchSolicitadasOfCronica,
  solicitadaKeys,
} from "../../../reactquery/cronica/solicitadas";
import Newspaper from "./Newspaper";

/* El diario que quedó guardado con una crónica ya publicada */
const SolicitadasOfYear = ({ cronicaId, year }) => {
  const [page, setPage] = useState(1);
  const { data } = useQuery({
    queryKey: solicitadaKeys.ofCronica(cronicaId),
    queryFn: () => fetchSolicitadasOfCronica(cronicaId),
  });
  const solicitadas = data?.solicitadas ?? [];
  if (solicitadas.length === 0) return null;

  return (
    <section className="crs-year">
      <Newspaper solicitadas={solicitadas} page={page} onPage={setPage}>
        <header className="crs-masthead crs-masthead--year">
          <h2>Las solicitadas de {year}</h2>
        </header>
      </Newspaper>
    </section>
  );
};

export default SolicitadasOfYear;
