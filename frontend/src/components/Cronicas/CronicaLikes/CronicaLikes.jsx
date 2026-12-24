//Import React & Hooks
import React, { useState } from "react";

//Import CSS & styles
import "./CronicaLikesStyles.css";

//Import components
import CronicaAvatar from "../CronicaAvatar/CronicaAvatar";

const MAX_AVATARS = 5;
const MAX_NAMES = 2;

/* "Juan", "Juan y Pedro", "Juan, Pedro y 6 más" */
const joinNames = (names) =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;

/* Botón de me gusta. compact: el de la portada, solo corazón y número */
export const LikeButton = ({ likes, liked, disabled, onToggle, compact }) => (
  <button
    type="button"
    className={`crk-btn${compact ? " crk-btn--compact" : ""}${liked ? " is-liked" : ""}`}
    aria-pressed={liked}
    aria-label={compact ? `Me gusta (${likes.length})` : undefined}
    disabled={disabled}
    onClick={onToggle}
  >
    <i className={`${liked ? "fa-solid" : "fa-regular"} fa-heart`}></i>
    {!compact && <div>{liked ? "Te gustó" : "Me gusta"}</div>}
    {(compact || likes.length > 0) && <b>{likes.length}</b>}
  </button>
);

/* Quiénes pusieron me gusta. Un usuario eliminado cuenta en el total, pero
   ya no tiene nombre para mostrar. */
export const LikedBy = ({ likes, users, userId }) => {
  const [expanded, setExpanded] = useState(false);

  // En el orden en que lo pusieron, y uno mismo siempre primero
  const people = likes
    .map((id) => users.find((user) => user._id === id))
    .filter(Boolean)
    .sort((a, b) => (b._id === userId) - (a._id === userId));
  // Si el único es uno mismo, el botón ya lo dice
  if (!people.some((user) => user._id !== userId)) return null;

  const nameOf = (user) =>
    user._id === userId ? "vos" : `${user.first_name} ${user.last_name}`;
  // Nunca "y 1 más": en ese lugar entra el nombre que falta
  const showAll = expanded || likes.length <= MAX_NAMES + 1;
  const names = people.slice(0, showAll ? undefined : MAX_NAMES).map(nameOf);
  const hidden = likes.length - names.length;

  return (
    <div className="crk-by">
      <div className="crk-avatars">
        {people.slice(0, MAX_AVATARS).map((user) => (
          <CronicaAvatar key={user._id} user={user} />
        ))}
      </div>
      <p>
        {likes.length === 1 ? "Le gustó a" : "Les gustó a"}{" "}
        {showAll ? joinNames(names) : `${names.join(", ")} `}
        {!showAll && (
          <button type="button" onClick={() => setExpanded(true)}>
            y {hidden} más
          </button>
        )}
      </p>
    </div>
  );
};
