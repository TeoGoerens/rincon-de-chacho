import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";

import CronicaHome from "./CronicaHome/CronicaHome";
import CronicaDetail from "./CronicaDetail/CronicaDetail";

/* Sub-secciones que estuvieron publicadas "en construcción" */
const RETIRED_PATHS = ["premios", "solicitada", "pizarra"];

const CronicaRoutes = () => (
  <Routes>
    <Route path="/" element={<CronicaHome />} />
    {RETIRED_PATHS.map((path) => (
      <Route
        key={path}
        path={path}
        element={<Navigate to="/cronicas" replace />}
      />
    ))}
    <Route path=":id" element={<CronicaDetail />} />
  </Routes>
);

export default CronicaRoutes;
