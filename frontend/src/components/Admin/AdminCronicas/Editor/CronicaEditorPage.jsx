import React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import fetchCronicaById from "../../../../reactquery/cronica/fetchCronicaById";
import AdminMenu from "../../AdminMenu";
import CronicaEditor from "./CronicaEditor";
import "./CronicaEditorStyles.css";

/* Crear y editar son la misma pantalla. Se carga la crónica UNA vez: un
   refetch en segundo plano no puede pisar lo que se está escribiendo. */
const CronicaEditorPage = () => {
  const { id } = useParams();

  const { data, isError, error } = useQuery({
    queryKey: ["cronica-editor", id],
    queryFn: () => fetchCronicaById(id),
    enabled: !!id,
    staleTime: Infinity,
    gcTime: 0,
  });

  return (
    <>
      <AdminMenu />
      {!id || data ? (
        <CronicaEditor key={id ?? "nueva"} initial={data?.cronica ?? null} />
      ) : (
        <div className="ce">
          <p className="ce-state">
            {isError ? error.message : "Cargando crónica..."}
          </p>
          {isError && (
            <Link className="ce-btn" to="/admin/cronicas">
              Volver
            </Link>
          )}
        </div>
      )}
    </>
  );
};

export default CronicaEditorPage;
