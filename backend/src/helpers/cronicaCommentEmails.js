/* Mails de los comentarios de Crónicas, uno por cada comentario o respuesta:
   - Administradores: todo lo que se escribe, en cualquier crónica.
   - El resto: lo que se escribe en los hilos donde participaron.
   Quien escribe nunca recibe su propio aviso. */

import Cronica from "../dao/models/cronicas/cronicaModel.js";
import CronicaComment from "../dao/models/cronicas/cronicaCommentModel.js";
import User from "../dao/models/userModel.js";
import { sendBulkEmail } from "./sendBulkEmail.js";
import { buildProdeEmailHTML, escapeHtml } from "./prodeEmailTemplate.js";

const SITE_URL = "https://elrincondechacho.com";
const MAX_TEXT = 280;

const USER_FIELDS = "email first_name last_name";

const excerpt = (text) =>
  escapeHtml(text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}...` : text);

/* Una vez cada uno, aunque sea administrador y también participe del hilo.
   Los usuarios eliminados llegan como null. */
export const getRecipients = (comment, admins, senderId) => {
  const recipients = new Map();
  [
    comment.userId,
    ...comment.replies.map((reply) => reply.userId),
    ...admins,
  ].forEach((user) => {
    if (user?.email && String(user._id) !== String(senderId)) {
      recipients.set(String(user._id), user);
    }
  });
  return [...recipients.values()];
};

/* Título según qué relación tiene cada uno con lo que se escribió */
const getTitle = (recipient, comment, isReply) => {
  const isSame = (user) => user && String(user._id) === String(recipient._id);

  if (!isReply) return "Nuevo comentario";
  if (isSame(comment.userId)) return "Respondieron tu comentario";
  if (comment.replies.some((reply) => isSame(reply.userId))) {
    return "Sigue la charla en la que comentaste";
  }
  return "Nueva respuesta en un comentario";
};

const sendCommentEmails = async ({ commentId, senderId, text, isReply }) => {
  const [comment, sender, admins] = await Promise.all([
    CronicaComment.findById(commentId)
      .populate("userId", USER_FIELDS)
      .populate("replies.userId", USER_FIELDS),
    User.findById(senderId).select(USER_FIELDS),
    User.find({ is_admin: true }).select(USER_FIELDS),
  ]);
  if (!comment) return;

  const cronica = await Cronica.findById(comment.cronicaId).select("year");
  const senderName = sender
    ? `${sender.first_name} ${sender.last_name}`
    : "Alguien";

  const results = await Promise.allSettled(
    getRecipients(comment, admins, senderId).map((recipient) => {
      const title = getTitle(recipient, comment, isReply);
      return sendBulkEmail({
        recipients: [recipient],
        subject: `${title} en la crónica ${cronica?.year ?? ""}`.trim(),
        generateHTML: () =>
          buildProdeEmailHTML({
            section: "Cr&oacute;nicas",
            footerReason:
              "Recib&iacute;s este mail porque participaste de la charla o sos administrador de elrincondechacho.com",
            iconHtml: "&#10077;",
            title,
            bodyHtml: `Hola ${escapeHtml(recipient.first_name)}, ${escapeHtml(senderName)} escribi&oacute; en la cr&oacute;nica ${cronica?.year ?? ""}:<br><br><em>${excerpt(text)}</em>`,
            ctaLabel: "Ver la charla",
            ctaUrl: `${SITE_URL}/cronicas/${comment.cronicaId}`,
          }),
      });
    }),
  );

  results
    .filter((result) => result.status === "rejected")
    .forEach((result) =>
      console.error("Falló un mail de comentario:", result.reason?.message),
    );
};

/* Se llama sin esperarla y nunca lanza: el comentario ya está guardado y un
   mail caído no puede informarle un error a quien lo escribió. */
export const notifyComment = (data) =>
  sendCommentEmails(data).catch((error) =>
    console.error("Falló el aviso de comentario:", error.message),
  );
