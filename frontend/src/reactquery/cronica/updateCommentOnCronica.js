import cronicaRequest from "./cronicaRequest";

const updateCommentOnCronica = ({ commentId, comment }) =>
  cronicaRequest("put", `/comment/${commentId}`, { comment });

export default updateCommentOnCronica;
