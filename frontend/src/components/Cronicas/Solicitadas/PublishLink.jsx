import React from "react";
import { Link } from "react-router-dom";

const PublishLink = () => (
  <Link className="crs-cta" to="/cronicas/solicitadas/nueva">
    <i className="fa-solid fa-pen-nib"></i>
    <b>Publicar una solicitada</b>
  </Link>
);

export default PublishLink;
