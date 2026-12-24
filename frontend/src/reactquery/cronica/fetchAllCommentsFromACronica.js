import cronicaRequest from "./cronicaRequest";

const fetchAllCommentsFromACronica = (cronicaId) =>
  cronicaRequest("get", `/comment/${cronicaId}`);

export default fetchAllCommentsFromACronica;
