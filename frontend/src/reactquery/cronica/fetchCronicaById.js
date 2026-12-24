import cronicaRequest from "./cronicaRequest";

const fetchCronicaById = (cronicaId) =>
  cronicaRequest("get", `/${cronicaId}`);

export default fetchCronicaById;
