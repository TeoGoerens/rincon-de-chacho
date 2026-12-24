import React from "react";
import "./CronicaAvatarStyles.css";

/* Misma regla que el menú de usuario: la imagen de pixabay es la de fábrica */
const CronicaAvatar = ({ user }) =>
  user?.profile_picture && !user.profile_picture.includes("pixabay.com") ? (
    <img className="cru-avatar" src={user.profile_picture} alt="" />
  ) : (
    <div className="cru-avatar" aria-hidden="true">
      {user?.first_name?.[0]?.toUpperCase() ?? "?"}
    </div>
  );

export default CronicaAvatar;
