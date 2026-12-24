import cronicaRequest from "./cronicaRequest";

const createReplyOnAComment = ({ commentId, reply }) =>
  cronicaRequest("post", `/comment/${commentId}/reply`, { reply });

export default createReplyOnAComment;
