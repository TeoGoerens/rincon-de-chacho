import cronicaRequest from "./cronicaRequest";

const fetchAllCronicas = () =>
  cronicaRequest("get");

export default fetchAllCronicas;
