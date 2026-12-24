import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

import {
  EMPTY_MEDIA,
  MAX_TEXT,
  mediaOf,
} from "../../../helpers/cronicas/solicitadas";
import {
  createDescargo,
  solicitadaKeys,
  updateDescargo,
} from "../../../reactquery/cronica/solicitadas";
import MediaPicker from "./MediaPicker";
import PaperText from "./PaperText";

/* Escribir el descargo, o corregirlo si lo hace un administrador */
const DescargoForm = ({ solicitada, onClose }) => {
  const { _id: id, reply } = solicitada;
  const queryClient = useQueryClient();
  const [text, setText] = useState(reply?.text ?? "");
  const [media, setMedia] = useState(reply ? mediaOf(reply) : EMPTY_MEDIA);
  const [uploading, setUploading] = useState(false);

  const { mutate, isPending } = useMutation({
    mutationFn: () =>
      (reply ? updateDescargo : createDescargo)(id, { text, ...media }),
    onSuccess: () => {
      toast.success(reply ? "Descargo guardado" : "Descargo publicado");
      onClose();
      return queryClient.invalidateQueries({ queryKey: solicitadaKeys.all });
    },
    onError: (failure) => toast.error(failure.message),
  });

  return (
    <form
      className="crs-compose"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim() && !uploading && !isPending) mutate();
      }}
    >
      <h2>{reply ? "Editar el descargo" : "Tu descargo"}</h2>
      <PaperText
        className="crs-write-text"
        value={text}
        onChange={setText}
        maxLength={MAX_TEXT}
        label="Tu descargo"
        placeholder="Contá tu versión"
        autoFocus
      />
      {!reply && (
        <small>Es uno solo y después no lo vas a poder cambiar.</small>
      )}
      <MediaPicker media={media} setMedia={setMedia} onBusy={setUploading} />
      <div className="crs-form-actions">
        <button type="button" className="crs-btn" onClick={onClose}>
          Cancelar
        </button>
        <button
          type="submit"
          className="crs-cta"
          disabled={!text.trim() || uploading || isPending}
        >
          {isPending
            ? "Guardando..."
            : uploading
              ? "Subiendo archivos..."
              : reply
                ? "Guardar"
                : "Publicar descargo"}
        </button>
      </div>
    </form>
  );
};

export default DescargoForm;
