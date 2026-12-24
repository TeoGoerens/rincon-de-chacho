import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import CronicaHome from "./CronicaHome/CronicaHome";
import CronicaDetail from "./CronicaDetail/CronicaDetail";

import SolicitadasHome from "./Solicitadas/SolicitadasHome";
import SolicitadaDetail from "./Solicitadas/SolicitadaDetail";
import SolicitadaForm from "./Solicitadas/SolicitadaForm";

/* Sub-secciones que estuvieron publicadas "en construcción" */
const RETIRED_PATHS = {
  premios: "/cronicas",
  pizarra: "/cronicas",
  solicitada: "/cronicas/solicitadas",
};

const CronicaRoutes = () => (
  <Routes>
    <Route path="/" element={<CronicaHome />} />
    {Object.entries(RETIRED_PATHS).map(([path, to]) => (
      <Route key={path} path={path} element={<Navigate to={to} replace />} />
    ))}
    <Route path="solicitadas" element={<SolicitadasHome />} />
    <Route path="solicitadas/nueva" element={<SolicitadaForm />} />
    <Route path="solicitadas/:id" element={<SolicitadaDetail />} />
    <Route path="solicitadas/:id/editar" element={<SolicitadaForm />} />
    <Route path=":id" element={<CronicaDetail />} />
  </Routes>
);

export default CronicaRoutes;
