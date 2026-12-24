import cronicaRequest from "./cronicaRequest";

const updateCronicaViewsById = (cronicaId) =>
  cronicaRequest("put", `/${cronicaId}/views`, {});

export default updateCronicaViewsById;
