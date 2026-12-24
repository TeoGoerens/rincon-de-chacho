// Import React dependencies
import React from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

// Imports CSS & helpers
import "./CronicaIndexStyles.css";
import { formatDate } from "../../../../helpers/dateFormatter";
import contentSummary from "../../../../helpers/cronicas/contentSummary";

//Import React Query functions
import fetchAllCronicasAdmin from "../../../../reactquery/cronica/fetchAllCronicasAdmin";
import deleteCronica from "../../../../reactquery/cronica/deleteCronica";

// Import components
import DeleteButton from "../../../Layout/Buttons/DeleteButton";
import EditButton from "../../../Layout/Buttons/EditButton";
import ViewButton from "../../../Layout/Buttons/ViewButton";

const CronicaIndex = () => {
  const queryClient = useQueryClient();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["cronicas-admin"],
    queryFn: fetchAllCronicasAdmin,
  });

  const deleteMutation = useMutation({
    mutationFn: deleteCronica,
    onSuccess: () => {
      toast.success("Crónica eliminada");
      queryClient.invalidateQueries({ queryKey: ["cronicas-admin"] });
      queryClient.invalidateQueries({ queryKey: ["fetchAllCronicas"] });
    },
    onError: (failure) => toast.error(failure.message),
  });

  const cronicas = data?.cronicas ?? [];

  return (
    <div className="aci">
      <header className="aci-header">
        <div>
          <h1>Crónicas</h1>
          <p>{data ? `${cronicas.length} en total` : "Cargando..."}</p>
        </div>
        <Link className="aci-create" to="/admin/cronicas/crear">
          <i className="fa-solid fa-plus"></i> Nueva crónica
        </Link>
      </header>

      {isLoading || isError || cronicas.length === 0 ? (
        <p className="aci-state">
          {isLoading
            ? "Cargando crónicas..."
            : isError
              ? error.message
              : "Todavía no hay crónicas. Creá la primera."}
        </p>
      ) : (
        <ul className="aci-list">
          {cronicas.map((cronica) => {
            const isDraft = cronica.status === "draft";
            return (
              <li className="aci-row" key={cronica._id}>
                <strong className="aci-year">{cronica.year ?? "—"}</strong>
                {cronica.heroImage ? (
                  <img src={cronica.heroImage} alt="" loading="lazy" />
                ) : (
                  <div className="aci-no-image">
                    <i className="fa-regular fa-image"></i>
                  </div>
                )}
                <div className="aci-info">
                  <h2>{cronica.title || "Sin título"}</h2>
                  <p>
                    {[
                      isDraft
                        ? `Editado el ${formatDate(cronica.updatedAt)}`
                        : `Publicada el ${formatDate(cronica.publishedDate)}`,
                      contentSummary(cronica),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div
                  className={`aci-badge aci-badge--${isDraft ? "draft" : "published"}`}
                >
                  {isDraft ? "Borrador" : "Publicada"}
                </div>
                <div className="aci-actions">
                  <ViewButton to={`/cronicas/${cronica._id}`} />
                  <EditButton to={`/admin/cronicas/editar/${cronica._id}`} />
                  <DeleteButton
                    onClick={deleteMutation.mutate}
                    id={{ cronicaId: cronica._id }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default CronicaIndex;
