import cronicaRequest from "./cronicaRequest";

const updateCronicaLikesById = (cronicaId) =>
  cronicaRequest("put", `/${cronicaId}/likes`, {});

export default updateCronicaLikesById;
