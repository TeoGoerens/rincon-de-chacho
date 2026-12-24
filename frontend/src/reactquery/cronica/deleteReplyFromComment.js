import cronicaRequest from "./cronicaRequest";

const deleteReplyFromComment = ({ commentId, replyId }) =>
  cronicaRequest("delete", `/comment/${commentId}/reply/${replyId}`);

export default deleteReplyFromComment;
