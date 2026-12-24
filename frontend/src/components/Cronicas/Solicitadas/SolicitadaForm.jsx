//Import React & Hooks
import React, { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

//Import CSS & styles
import "./SolicitadasStyles.css";

//Import helpers
import {
  canEdit,
  EMPTY_MEDIA,
  fullName,
  MAX_TEXT,
  MAX_TITLE,
  mediaOf,
  titleSize,
} from "../../../helpers/cronicas/solicitadas";

//Import React Query functions
import { getUserName } from "../../../reactquery/getUserInformation";
import {
  createSolicitada,
  fetchSolicitada,
  fetchSolicitadaPeople,
  solicitadaKeys,
  updateSolicitada,
} from "../../../reactquery/cronica/solicitadas";

//Import components
import MediaPicker from "./MediaPicker";
import PaperText from "./PaperText";

//----------------------------------------
//PIEZAS
//----------------------------------------

/* Elegir una entre dos o tres opciones, todas a la vista */
const Choice = ({ legend, options, value, onChange }) => (
  <fieldset className="crs-field">
    <legend>{legend}</legend>
    <div className="crs-choice">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="crs-chip"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  </fieldset>
);

/* initial: la solicitada que se edita, o nada si es nueva */
const Form = ({ initial }) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const [media, setMedia] = useState(initial ? mediaOf(initial) : EMPTY_MEDIA);
  const [purpose, setPurpose] = useState("cronica");
  const [visibility, setVisibility] = useState("public");
  const [taggedId, setTaggedId] = useState("");
  const [uploading, setUploading] = useState(false);

  const { data: peopleData } = useQuery({
    queryKey: solicitadaKeys.people(),
    queryFn: fetchSolicitadaPeople,
    enabled: !initial,
  });

  const { mutate, isPending } = useMutation({
    mutationFn: () => {
      const content = { title, text, ...media };
      return initial
        ? updateSolicitada(initial._id, content)
        : createSolicitada({ ...content, purpose, visibility, taggedId });
    },
    onSuccess: ({ solicitada }) => {
      queryClient.invalidateQueries({ queryKey: solicitadaKeys.all });
      toast.success(
        initial
          ? "Cambios guardados"
          : visibility === "public"
            ? "Publicada. Ya le avisamos al grupo"
            : "Enviada a los administradores",
      );
      navigate(`/cronicas/solicitadas/${solicitada._id}`, { replace: true });
    },
    onError: (failure) => toast.error(failure.message),
  });

  const isNomination = purpose === "premio";
  const people = peopleData?.people ?? [];
  const nominee = isNomination && people.find(({ _id }) => _id === taggedId);
  const author = initial?.authorId ?? getUserName();
  const ready =
    title.trim() && text.trim() && (initial || !isNomination || taggedId);
  const back = initial
    ? `/cronicas/solicitadas/${initial._id}`
    : "/cronicas/solicitadas";

  return (
    <div className="crs">
      <form
        className="crs-inner"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready && !uploading && !isPending) mutate();
        }}
      >
        <Link className="crs-back" to={back}>
          <i className="fa-solid fa-arrow-left"></i>
          <b>{initial ? "Volver" : "Solicitadas"}</b>
        </Link>
        <h1 className="crs-sr-only">
          {initial ? "Editar solicitada" : "Nueva solicitada"}
        </h1>

        <div className={`crs-desk${initial ? " crs-desk--single" : ""}`}>
          {/* ── La hoja: se escribe donde después se lee ── */}
          <div className="crs-sheet crs-compose">
            <div className="crs-folio">
              <div>El Rincón de Chacho</div>
              <div>{initial ? "Editás tu solicitada" : "Tu solicitada"}</div>
            </div>
            {nominee && (
              <p className="crs-nominee">
                Se postula a <strong>{fullName(nominee)}</strong>
              </p>
            )}
            <PaperText
              className={`crs-write-title ${titleSize(title)}`}
              value={title}
              // Un titular es un solo renglón, aunque ocupe varios
              onChange={(value) => setTitle(value.replace(/\n/g, " "))}
              maxLength={MAX_TITLE}
              label="Título"
              placeholder="Escribí el título"
            />
            <PaperText
              className="crs-write-text"
              value={text}
              onChange={setText}
              maxLength={MAX_TEXT}
              label="¿Qué pasó?"
              placeholder={
                isNomination
                  ? "Contá qué hizo y para qué premio lo postulás"
                  : "Contá qué pasó, como querés que se recuerde"
              }
            />
            <MediaPicker
              media={media}
              setMedia={setMedia}
              onBusy={setUploading}
            />
            {author && <div className="crs-signature">{fullName(author)}</div>}
          </div>

          {/* ── Al costado: para qué, quién la ve, de quién habla ── */}
          <aside className="crs-options">
            {!initial && (
              <>
                <Choice
                  legend="¿Para qué es?"
                  value={purpose}
                  onChange={setPurpose}
                  options={[
                    { value: "cronica", label: "Que esté en la crónica" },
                    {
                      value: "premio",
                      label: "Postular a alguien para un premio",
                    },
                  ]}
                />
                <Choice
                  legend="¿Quién la ve?"
                  value={visibility}
                  onChange={setVisibility}
                  options={[
                    { value: "public", label: "Todo el grupo" },
                    { value: "private", label: "Solo los administradores" },
                  ]}
                />
                <label className="crs-field">
                  <b>
                    {isNomination
                      ? "¿A quién postulás?"
                      : "¿Hay un involucrado? (opcional)"}
                  </b>
                  <select
                    value={taggedId}
                    onChange={(e) => setTaggedId(e.target.value)}
                  >
                    <option value="">
                      {isNomination
                        ? "Elegí a una persona"
                        : "Nadie en particular"}
                    </option>
                    {people.map((person) => (
                      <option key={person._id} value={person._id}>
                        {fullName(person)}
                      </option>
                    ))}
                  </select>
                  <small>
                    {visibility === "public"
                      ? "Va a poder hacer su descargo, una sola vez."
                      : "No se entera: solo lo ven los administradores."}
                  </small>
                </label>
              </>
            )}

            <div className="crs-form-actions">
              <Link className="crs-btn" to={back}>
                Cancelar
              </Link>
              <button
                type="submit"
                className="crs-cta"
                disabled={!ready || uploading || isPending}
              >
                {isPending
                  ? "Guardando..."
                  : uploading
                    ? "Subiendo archivos..."
                    : initial
                      ? "Guardar"
                      : visibility === "public"
                        ? "Publicar"
                        : "Enviar"}
              </button>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
};

//----------------------------------------
//COMPONENT
//----------------------------------------

/* Sirve para publicar (/nueva) y para editar (/:id/editar) */
const SolicitadaForm = () => {
  const { id } = useParams();
  const { data, isLoading, isError, error } = useQuery({
    queryKey: solicitadaKeys.one(id),
    queryFn: () => fetchSolicitada(id),
    enabled: Boolean(id),
  });

  if (!id) return <Form />;
  if (isLoading || isError) {
    return (
      <div className="crs crs--state">
        <p>{isLoading ? "Abriendo la solicitada..." : error.message}</p>
      </div>
    );
  }
  if (!canEdit(data.solicitada)) {
    return <Navigate to={`/cronicas/solicitadas/${id}`} replace />;
  }
  return <Form key={id} initial={data.solicitada} />;
};

export default SolicitadaForm;
