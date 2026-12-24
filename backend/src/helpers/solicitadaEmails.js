/* Mails de las Solicitadas de Crónicas.
   - Pública: al etiquetado, uno propio; al resto, uno general que cuenta quién
     y el título, pero no el contenido.
   - Privada: solo a los administradores, con el contenido.
   - Descargo: al autor, uno propio; al resto, uno general.
   Quien escribe nunca recibe su propio aviso. */

import Solicitada from "../dao/models/cronicas/solicitadaModel.js";
import User from "../dao/models/userModel.js";
import { sendBulkEmail } from "./sendBulkEmail.js";
import { buildProdeEmailHTML, escapeHtml } from "./prodeEmailTemplate.js";

const SITE_URL = "https://elrincondechacho.com/cronicas/solicitadas";
const USER_FIELDS = "first_name last_name email is_admin";
const MAX_TEXT = 400;

const same = (a, b) => Boolean(a && b) && String(a._id) === String(b._id);
const fullName = (user) =>
  user ? `${user.first_name} ${user.last_name}` : "Alguien";
const excerpt = (text) =>
  escapeHtml(text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}...` : text);

/* --------------- QUÉ RECIBE CADA UNO --------------- */
/* Devuelven [{ user, title, body, ctaLabel }]. Sin envíos: se pueden probar. */

export const buildNewSolicitadaMails = (solicitada, users) => {
  const { authorId: author, taggedId: tagged } = solicitada;
  const authorName = fullName(author);
  const headline = `<strong>${escapeHtml(solicitada.title)}</strong>`;
  const others = users.filter((user) => !same(user, author));

  if (solicitada.visibility === "private") {
    const about = tagged ? ` Etiquet&oacute; a ${escapeHtml(fullName(tagged))}.` : "";
    return others
      .filter((user) => user.is_admin)
      .map((user) => ({
        user,
        title: "Nueva solicitada privada",
        body: `${escapeHtml(authorName)} les mand&oacute; una solicitada solo a los administradores:<br><br>${headline}<br><em>${excerpt(solicitada.text)}</em><br><br>${about}`,
        ctaLabel: "Ver la solicitada",
      }));
  }

  return others.map((user) =>
    same(user, tagged)
      ? {
          user,
          title: "Te nombraron en una solicitada",
          body: `${escapeHtml(authorName)} public&oacute; una solicitada y te etiquet&oacute;:<br><br>${headline}<br><br>Ten&eacute;s derecho a hacer tu descargo.`,
          ctaLabel: "Leerla y responder",
        }
      : {
          user,
          title: "Hay una nueva solicitada",
          body: `${escapeHtml(authorName)} public&oacute; una solicitada:<br><br>${headline}`,
          ctaLabel: "Ver la solicitada",
        },
  );
};

export const buildDescargoMails = (solicitada, users) => {
  const { authorId: author, taggedId: tagged } = solicitada;
  const headline = `<strong>${escapeHtml(solicitada.title)}</strong>`;
  const taggedName = escapeHtml(fullName(tagged));

  return users
    .filter((user) => !same(user, tagged))
    .map((user) =>
      same(user, author)
        ? {
            user,
            title: "Respondieron tu solicitada",
            body: `${taggedName} hizo su descargo sobre tu solicitada:<br><br>${headline}`,
            ctaLabel: "Leer el descargo",
          }
        : {
            user,
            title: "Hay un descargo",
            body: `${taggedName} respondi&oacute; la solicitada de ${escapeHtml(fullName(author))}:<br><br>${headline}`,
            ctaLabel: "Leer el descargo",
          },
    );
};

/* month: 0 a 11. El de noviembre es el último antes de los premios. */
export const buildReminderMails = (users, month, openCount) => {
  const isLast = month === 10;
  const soFar =
    openCount === 0
      ? "Todav&iacute;a no hay ninguna: pod&eacute;s ser el primero."
      : openCount === 1
        ? "Hasta ahora hay una sola."
        : `Hasta ahora hay ${openCount}.`;

  return users.map((user) => ({
    user,
    title: isLast ? "Se termina el año" : "¿Pasó algo que haya que contar?",
    body: isLast
      ? `Se vienen la cr&oacute;nica y los premios del a&ntilde;o. Si qued&oacute; algo sin contar, o quer&eacute;s postular a alguien, este es el momento.<br><br>${soFar}`
      : `Si en estos meses hubo algo digno de la cr&oacute;nica, o alguien se gan&oacute; una postulaci&oacute;n a un premio, publicalo como solicitada.<br><br>${soFar}`,
    ctaLabel: "Publicar una solicitada",
  }));
};

/* --------------- ENVÍO --------------- */

const sendAll = async (mails, path = "") => {
  const results = await Promise.allSettled(
    mails.map(({ user, title, body, ctaLabel }) =>
      sendBulkEmail({
        recipients: [user],
        subject: title,
        generateHTML: () =>
          buildProdeEmailHTML({
            section: "Cr&oacute;nicas",
            footerReason:
              "Recib&iacute;s este mail porque sos parte de elrincondechacho.com",
            iconHtml: "&#9998;",
            title: escapeHtml(title),
            bodyHtml: `Hola ${escapeHtml(user.first_name)}.<br><br>${body}`,
            ctaLabel,
            ctaUrl: `${SITE_URL}${path}`,
          }),
      }),
    ),
  );
  results
    .filter((result) => result.status === "rejected")
    .forEach((result) =>
      console.error("Falló un mail de solicitada:", result.reason?.message),
    );
};

/* Nunca lanza: la solicitada ya está guardada y un mail caído no puede
   informarle un error a quien la escribió. */
const notify = async (solicitadaId, buildMails) => {
  try {
    const [solicitada, users] = await Promise.all([
      Solicitada.findById(solicitadaId).populate([
        { path: "authorId", select: USER_FIELDS },
        { path: "taggedId", select: USER_FIELDS },
      ]),
      User.find().select(USER_FIELDS),
    ]);
    if (solicitada) {
      await sendAll(buildMails(solicitada, users), `/${solicitada._id}`);
    }
  } catch (error) {
    console.error("Falló el aviso de solicitada:", error.message);
  }
};

export const notifyNewSolicitada = (id) => notify(id, buildNewSolicitadaMails);
export const notifyDescargo = (id) => notify(id, buildDescargoMails);

export const sendSolicitadaReminders = async (month) => {
  const [users, openCount] = await Promise.all([
    User.find().select(USER_FIELDS),
    Solicitada.countDocuments({ cronicaId: null }),
  ]);
  await sendAll(buildReminderMails(users, month, openCount), "/nueva");
};
