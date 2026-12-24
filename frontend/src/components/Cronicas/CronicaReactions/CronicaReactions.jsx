import React from "react";
import "./CronicaReactionsStyles.css";
import { getUserId } from "../../../reactquery/getUserInformation";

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

/* Las tres reacciones de un comentario, una respuesta o una solicitada */
const CronicaReactions = ({ entry, onReact }) => {
  const userId = getUserId();

  return REACTIONS.map(({ reaction, field, icon, label }) => (
    <button
      key={reaction}
      type="button"
      className={`crx-btn crx-btn--${reaction}`}
      title={label}
      aria-label={`${label} (${entry[field].length})`}
      aria-pressed={entry[field].includes(userId)}
      onClick={() => onReact(reaction)}
    >
      <i className={`fa-solid ${icon}`}></i>
      {entry[field].length > 0 && <b>{entry[field].length}</b>}
    </button>
  ));
};

export default CronicaReactions;
