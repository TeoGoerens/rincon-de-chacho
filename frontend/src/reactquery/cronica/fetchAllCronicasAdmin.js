import cronicaRequest from "./cronicaRequest";

const fetchAllCronicasAdmin = () =>
  cronicaRequest("get", "/admin/all");

export default fetchAllCronicasAdmin;
