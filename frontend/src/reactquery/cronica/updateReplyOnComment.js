import cronicaRequest from "./cronicaRequest";

const updateReplyOnComment = ({ commentId, replyId, reply }) =>
  cronicaRequest("put", `/comment/${commentId}/reply/${replyId}`, { reply });

export default updateReplyOnComment;
