import cronicaRequest from "./cronicaRequest";

const deleteCommentFromCronica = ({ commentId }) =>
  cronicaRequest("delete", `/comment/${commentId}`);

export default deleteCommentFromCronica;
