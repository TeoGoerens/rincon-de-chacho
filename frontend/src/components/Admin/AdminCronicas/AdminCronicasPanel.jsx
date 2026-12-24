import React from "react";

import AdminMenu from "../AdminMenu";
import CronicaIndex from "./Cronicas/CronicaIndex";
import "./AdminCronicasPanelStyles.css";

const AdminCronicasPanel = () => (
  <>
    <AdminMenu />
    <div className="acr">
      <CronicaIndex />
    </div>
  </>
);

export default AdminCronicasPanel;
