import cronicaRequest from "./cronicaRequest";

const createCronica = (data) =>
  cronicaRequest("post", "", data);

export default createCronica;
