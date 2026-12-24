import cronicaRequest from "./cronicaRequest";

/* reaction: "laugh" | "heart" | "clap". Con replyId, reacciona a la respuesta */
const toggleReaction = ({ commentId, replyId, reaction }) =>
  cronicaRequest(
    "put",
    `/comment/${commentId}${replyId ? `/reply/${replyId}` : ""}/reaction`,
    { reaction },
  );

export default toggleReaction;
