//Import React & Hooks
import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";

//Import CSS & styles
import "./CronicaCommentsStyles.css";

//Import helpers
import { formatDate } from "../../../helpers/dateFormatter";

//Import React Query functions
import { getUserId, getUserRole } from "../../../reactquery/getUserInformation";
import fetchAllCommentsFromACronica from "../../../reactquery/cronica/fetchAllCommentsFromACronica";
import createCommentOnACronica from "../../../reactquery/cronica/createCommentOnACronica";
import updateCommentOnCronica from "../../../reactquery/cronica/updateCommentOnCronica";
import deleteCommentFromCronica from "../../../reactquery/cronica/deleteCommentFromCronica";
import createReplyOnAComment from "../../../reactquery/cronica/createReplyOnAComment";
import updateReplyOnComment from "../../../reactquery/cronica/updateReplyOnComment";
import toggleReaction from "../../../reactquery/cronica/toggleReaction";
import deleteReplyFromComment from "../../../reactquery/cronica/deleteReplyFromComment";

//Import components
import CronicaAvatar from "../CronicaAvatar/CronicaAvatar";
import DeleteButton from "../../Layout/Buttons/DeleteButton";

//----------------------------------------
//PIEZAS
//----------------------------------------

/* Escribir o editar un comentario. onSubmit devuelve una promesa: el texto
   se borra recién cuando se guardó, para no perderlo si falla. */
const CommentForm = ({
  initial = "",
  placeholder,
  submitLabel,
  onSubmit,
  onCancel,
  autoFocus,
}) => {
  const [text, setText] = useState(initial);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      await onSubmit(text.trim());
      setText("");
      onCancel?.();
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <form className="crc-form" onSubmit={handleSubmit}>
      <textarea
        rows={3}
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => setText(e.target.value)}
      />
      <div className="crc-form-actions">
        {onCancel && (
          <button type="button" className="crc-btn" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button
          type="submit"
          className="crc-btn crc-btn--primary"
          disabled={!text.trim() || sending}
        >
          {sending ? "Enviando..." : submitLabel}
        </button>
      </div>
    </form>
  );
};

const REACTIONS = [
  {
    reaction: "laugh",
    field: "laughs",
    icon: "fa-face-laugh-squint",
    label: "Me hizo reír",
  },
  { reaction: "heart", field: "likes", icon: "fa-heart", label: "Me encanta" },
  {
    reaction: "clap",
    field: "claps",
    icon: "fa-hands-clapping",
    label: "Aplauso",
  },
];

/* Un comentario o una respuesta: se ven y se comportan igual */
const Entry = ({
  entry,
  text,
  onReact,
  onEdit,
  onDelete,
  onReply,
  children,
}) => {
  const [mode, setMode] = useState(null); // null | "edit" | "reply"
  const userId = getUserId();
  const author = entry.userId; // null si el usuario fue eliminado
  const isMine = author?._id === userId;
  const canDelete = isMine || getUserRole() === true;
  const close = () => setMode(null);

  return (
    <li className="crc-entry">
      <CronicaAvatar user={author} />
      <div className="crc-entry-main">
        <div className="crc-entry-head">
          <strong>
            {author
              ? `${author.first_name} ${author.last_name}`
              : "Usuario eliminado"}
          </strong>
          <time dateTime={entry.date}>{formatDate(entry.date)}</time>
        </div>

        {mode === "edit" ? (
          <CommentForm
            initial={text}
            placeholder="Editá tu comentario"
            submitLabel="Guardar"
            onSubmit={onEdit}
            onCancel={close}
            autoFocus
          />
        ) : (
          <p className="crc-text">{text}</p>
        )}

        <div className="crc-actions">
          {REACTIONS.map(({ reaction, field, icon, label }) => (
            <button
              key={reaction}
              type="button"
              className={`crc-reaction crc-reaction--${reaction}`}
              title={label}
              aria-label={`${label} (${entry[field].length})`}
              aria-pressed={entry[field].includes(userId)}
              onClick={() => onReact(reaction)}
            >
              <i className={`fa-solid ${icon}`}></i>
              {entry[field].length > 0 && <b>{entry[field].length}</b>}
            </button>
          ))}
          {onReply && (
            <button
              type="button"
              onClick={() => setMode(mode === "reply" ? null : "reply")}
            >
              <b>Responder</b>
            </button>
          )}
          {isMine && mode !== "edit" && (
            <button type="button" onClick={() => setMode("edit")}>
              <b>Editar</b>
            </button>
          )}
          {canDelete && <DeleteButton onClick={onDelete} id={entry._id} />}
        </div>

        {mode === "reply" && (
          <CommentForm
            placeholder="Escribí tu respuesta"
            submitLabel="Responder"
            onSubmit={onReply}
            onCancel={close}
            autoFocus
          />
        )}
        {children}
      </div>
    </li>
  );
};

//----------------------------------------
//COMPONENT
//----------------------------------------

const CronicaComments = ({ cronicaId }) => {
  const queryClient = useQueryClient();
  const queryKey = ["fetchAllCommentsFromACronica", cronicaId];

  const { data, isLoading, isError, error } = useQuery({
    queryKey,
    queryFn: () => fetchAllCommentsFromACronica(cronicaId),
  });

  // Todas las acciones hacen lo mismo: llamar, y recargar la conversación
  const { mutateAsync } = useMutation({
    mutationFn: ({ request, payload }) => request(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fetchAllCronicas"] });
      return queryClient.invalidateQueries({ queryKey });
    },
  });
  const run = (request, payload) => mutateAsync({ request, payload });
  const runQuietly = (request, payload) => () =>
    run(request, payload).catch((failure) => toast.error(failure.message));

  const react = (payload) => runQuietly(toggleReaction, payload)();

  const comments = data?.commentsByCronica ?? [];
  const total = comments.reduce(
    (sum, comment) => sum + 1 + comment.replies.length,
    0,
  );

  return (
    <section className="crc">
      <h2>Comentarios {total > 0 && <em>{total}</em>}</h2>

      <CommentForm
        placeholder="¿Qué te acordás de ese año?"
        submitLabel="Comentar"
        onSubmit={(comment) =>
          run(createCommentOnACronica, { cronicaId, comment })
        }
      />

      {isLoading && <p className="crc-state">Cargando comentarios...</p>}
      {isError && <p className="crc-state">{error.message}</p>}
      {data && comments.length === 0 && (
        <p className="crc-state">Todavía no comentó nadie. Arrancá vos.</p>
      )}

      <ul className="crc-list">
        {comments.map((comment) => {
          const ids = { commentId: comment._id };
          return (
            <Entry
              key={comment._id}
              entry={comment}
              text={comment.comment}
              onReact={(reaction) => react({ ...ids, reaction })}
              onEdit={(text) =>
                run(updateCommentOnCronica, { ...ids, comment: text })
              }
              onDelete={runQuietly(deleteCommentFromCronica, ids)}
              onReply={(reply) => run(createReplyOnAComment, { ...ids, reply })}
            >
              {comment.replies.length > 0 && (
                <ul className="crc-list crc-list--replies">
                  {comment.replies.map((reply) => {
                    const replyIds = { ...ids, replyId: reply._id };
                    return (
                      <Entry
                        key={reply._id}
                        entry={reply}
                        text={reply.reply}
                        onReact={(reaction) => react({ ...replyIds, reaction })}
                        onEdit={(text) =>
                          run(updateReplyOnComment, {
                            ...replyIds,
                            reply: text,
                          })
                        }
                        onDelete={runQuietly(deleteReplyFromComment, replyIds)}
                      />
                    );
                  })}
                </ul>
              )}
            </Entry>
          );
        })}
      </ul>
    </section>
  );
};

export default CronicaComments;
