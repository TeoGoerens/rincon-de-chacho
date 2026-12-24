import cronicaRequest from "./cronicaRequest";

const updateCronica = ({ cronicaId, data }) =>
  cronicaRequest("put", `/${cronicaId}`, data);

export default updateCronica;
