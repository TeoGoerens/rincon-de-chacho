//Import React & Hooks
import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

//Import CSS & styles
import "./SolicitadasStyles.css";

//Import helpers
import { formatDate } from "../../../helpers/dateFormatter";
import {
  canEdit,
  canReply,
  fullName,
  titleSize,
  waitsDescargo,
} from "../../../helpers/cronicas/solicitadas";

//Import React Query functions
import { getUserRole } from "../../../reactquery/getUserInformation";
import {
  deleteSolicitada,
  fetchSolicitada,
  reactToSolicitada,
  solicitadaKeys,
} from "../../../reactquery/cronica/solicitadas";

//Import components
import ConfirmModal from "../../Admin/AdminCronicas/Editor/ConfirmModal";
import CronicaReactions from "../CronicaReactions/CronicaReactions";
import DescargoForm from "./DescargoForm";
import SolicitadaMedia from "./SolicitadaMedia";

//----------------------------------------
//PIEZAS
//----------------------------------------

/* Cada voz: la solicitada y el descargo se ven exactamente igual */
const Voice = ({ user, role, date, content, action }) => (
  <section className="crs-voice">
    <header>
      <h2>{role}</h2>
      {action}
    </header>
    <p>{content.text}</p>
    <SolicitadaMedia media={content} owner={fullName(user)} />
    <div className="crs-signature">{fullName(user)}</div>
    <small>
      {fullName(user)}, {formatDate(date)}
    </small>
  </section>
);

/* El lugar del descargo mientras no llega */
const Reserved = ({ solicitada, onWrite }) => (
  <section className="crs-voice">
    <header>
      <h2>Descargo</h2>
    </header>
    <div className="crs-reserved crs-reserved--full">
      {canReply(solicitada) ? (
        <>
          <p>Te nombraron. Este espacio es tuyo para contar tu versión.</p>
          <button type="button" className="crs-cta" onClick={onWrite}>
            <i className="fa-solid fa-pen-nib"></i>
            <b>Hacer mi descargo</b>
          </button>
        </>
      ) : (
        <p>
          Espacio reservado para el descargo de {fullName(solicitada.taggedId)}
        </p>
      )}
    </div>
  </section>
);

//----------------------------------------
//COMPONENT
//----------------------------------------

const SolicitadaDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [writing, setWriting] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: solicitadaKeys.one(id),
    queryFn: () => fetchSolicitada(id),
    retry: (count, failure) => failure.status !== 404 && count < 2,
  });
  const solicitada = data?.solicitada;

  const reaction = useMutation({
    mutationFn: (name) => reactToSolicitada(id, name),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: solicitadaKeys.all }),
    onError: (failure) => toast.error(failure.message),
  });

  const removal = useMutation({
    mutationFn: () => deleteSolicitada(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: solicitadaKeys.one(id) });
      queryClient.invalidateQueries({ queryKey: solicitadaKeys.all });
      toast.success("Solicitada eliminada");
      navigate("/cronicas/solicitadas", { replace: true });
    },
    onError: (failure) => toast.error(failure.message),
  });

  if (isLoading || isError) {
    return (
      <div className="crs crs--state">
        <p>{isLoading ? "Abriendo la solicitada..." : error.message}</p>
        {isError && <Link to="/cronicas/solicitadas">Ver las solicitadas</Link>}
      </div>
    );
  }

  const { authorId: author, taggedId: tagged, reply, cronicaId } = solicitada;
  const isAdmin = getUserRole() === true;
  const editable = canEdit(solicitada);
  const waiting = waitsDescargo(solicitada);
  const twoVoices = Boolean(reply) || waiting;
  const isNomination = solicitada.purpose === "premio";

  return (
    <div className="crs">
      <article className={`crs-inner${twoVoices ? "" : " crs-inner--narrow"}`}>
        <Link
          className="crs-back"
          to={
            cronicaId ? `/cronicas/${cronicaId._id}` : "/cronicas/solicitadas"
          }
        >
          <i className="fa-solid fa-arrow-left"></i>
          <b>{cronicaId ? `Crónica ${cronicaId.year}` : "Solicitadas"}</b>
        </Link>

        <div className="crs-sheet">
          <div className="crs-folio">
            <div>El Rincón de Chacho</div>
            <div>
              {solicitada.visibility === "private"
                ? "Privada: solo la ven los administradores"
                : formatDate(solicitada.createdAt)}
            </div>
          </div>

          <header className="crs-headline">
            {tagged && isNomination && (
              <p className="crs-nominee">
                Se postula a <strong>{fullName(tagged)}</strong>
              </p>
            )}
            <h1 className={titleSize(solicitada.title)}>{solicitada.title}</h1>
            {tagged && !isNomination && (
              <p>
                Sobre <strong>{fullName(tagged)}</strong>
              </p>
            )}
          </header>

          <div className={`crs-voices${twoVoices ? " crs-voices--two" : ""}`}>
            <Voice
              user={author}
              role="Solicitada"
              date={solicitada.createdAt}
              content={solicitada}
            />
            {writing ? (
              <DescargoForm
                solicitada={solicitada}
                onClose={() => setWriting(false)}
              />
            ) : reply ? (
              <Voice
                user={tagged}
                role="Descargo"
                date={reply.date}
                content={reply}
                action={
                  isAdmin && (
                    <button
                      type="button"
                      className="crs-text-btn"
                      onClick={() => setWriting(true)}
                    >
                      Editar
                    </button>
                  )
                }
              />
            ) : (
              waiting && (
                <Reserved
                  solicitada={solicitada}
                  onWrite={() => setWriting(true)}
                />
              )
            )}
          </div>

          <footer className="crs-foot">
            <div className="crs-reactions">
              <CronicaReactions
                entry={solicitada}
                onReact={(name) => !reaction.isPending && reaction.mutate(name)}
              />
            </div>
            <div className="crs-foot-actions">
              {editable && (
                <Link
                  className="crs-text-btn"
                  to={`/cronicas/solicitadas/${id}/editar`}
                >
                  Editar
                </Link>
              )}
              {(editable || isAdmin) && (
                <button
                  type="button"
                  className="crs-text-btn crs-text-btn--danger"
                  disabled={removal.isPending}
                  onClick={() => setConfirming(true)}
                >
                  Eliminar
                </button>
              )}
            </div>
          </footer>
        </div>
      </article>

      {confirming && (
        <ConfirmModal
          title="¿Eliminar la solicitada?"
          text={
            reply
              ? "Se borra junto con su descargo y sus archivos. No se puede deshacer."
              : "Se borra con sus archivos. No se puede deshacer."
          }
          confirmLabel="Eliminar"
          danger
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            removal.mutate();
          }}
        />
      )}
    </div>
  );
};

export default SolicitadaDetail;
