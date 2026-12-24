import { getUserId } from "../../reactquery/getUserInformation";

/* Los mismos topes que valida el backend (solicitadaRepository.js) */
export const MAX_TITLE = 120;
export const MAX_TEXT = 4000;
export const MEDIA_TYPES = [
  {
    kind: "image",
    field: "images",
    max: 5,
    label: "Foto",
    what: "fotos",
    maxLabel: "5 fotos",
    icon: "fa-image",
    accept: "image/*",
  },
  {
    kind: "video",
    field: "videos",
    max: 1,
    label: "Video",
    what: "un video",
    maxLabel: "1 video",
    icon: "fa-video",
    accept: "video/*",
  },
  {
    kind: "audio",
    field: "audios",
    max: 1,
    label: "Audio",
    what: "un audio",
    maxLabel: "1 audio",
    icon: "fa-microphone",
    // .opus y .m4a: los de WhatsApp, que algunos celulares no reconocen
    accept: "audio/*,.opus,.ogg,.m4a,.mp3",
  },
];
export const EMPTY_MEDIA = { images: [], videos: [], audios: [] };
export const mediaOf = ({ images, videos, audios }) => ({
  images,
  videos,
  audios,
});

// Un usuario eliminado llega como null
export const fullName = (user) =>
  user ? `${user.first_name} ${user.last_name}` : "Usuario eliminado";

export const countReactions = ({ laughs, likes, claps }) =>
  laughs.length + likes.length + claps.length;

export const waitsDescargo = ({ visibility, taggedId, reply, cronicaId }) =>
  visibility === "public" && Boolean(taggedId) && !reply && !cronicaId;

/* Quien la escribió, mientras no tenga descargo ni crónica publicada */
export const canEdit = ({ authorId, reply, cronicaId }) =>
  authorId?._id === getUserId() && !reply && !cronicaId;

export const canReply = (solicitada) =>
  waitsDescargo(solicitada) && solicitada.taggedId._id === getUserId();

/* Un título largo va en letra más chica, para no comerse la hoja */
export const titleSize = (title) => {
  if (title.length > 70) return "crs-title--small";
  return title.length > 36 ? "crs-title--medium" : "";
};

/* Las secretas que este usuario no puede leer */
export const hiddenCount = (solicitadas, privateCount) =>
  privateCount -
  solicitadas.filter(({ visibility }) => visibility === "private").length;

/* "5 solicitadas públicas y 2 secretas". Las privadas se cuentan aparte: quien no es
   administrador sabe que existen, pero no las ve. */
export const openSummary = (solicitadas, privateCount) => {
  const publicCount = solicitadas.filter(
    ({ visibility }) => visibility === "public",
  ).length;
  const noun = (count) => (count === 1 ? "solicitada" : "solicitadas");
  const ending = (count, word) => (count === 1 ? word : `${word}s`);

  if (publicCount === 0) {
    return `${privateCount} ${noun(privateCount)} ${ending(privateCount, "secreta")}`;
  }
  const start = `${publicCount} ${noun(publicCount)} ${ending(publicCount, "pública")}`;
  return privateCount === 0
    ? start
    : `${start} y ${privateCount} ${ending(privateCount, "secreta")}`;
};
