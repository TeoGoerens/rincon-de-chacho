import cronicaRequest from "./cronicaRequest";

const restoreCronicaOriginal = (cronicaId) =>
  cronicaRequest("post", `/${cronicaId}/restore-original`);

export default restoreCronicaOriginal;
