import cronicaRequest from "./cronicaRequest";

const publishCronica = ({ cronicaId, notify }) =>
  cronicaRequest("post", `/${cronicaId}/publish`, { notify });

export default publishCronica;
