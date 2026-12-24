import cronicaRequest from "./cronicaRequest";

const createCommentOnACronica = ({ cronicaId, comment }) =>
  cronicaRequest("post", `/comment/${cronicaId}`, { comment });

export default createCommentOnACronica;
