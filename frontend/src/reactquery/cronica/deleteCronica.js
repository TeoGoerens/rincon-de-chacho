import cronicaRequest from "./cronicaRequest";

const deleteCronica = ({ cronicaId }) =>
  cronicaRequest("delete", `/${cronicaId}`);

export default deleteCronica;
